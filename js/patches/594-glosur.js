/* === 594 — GLÓSUR: FRJÁLS SKJÖL OG TÖFLUR Á HVERJU FYRIRTÆKI — 27.12.2026 ============================================
 *
 * Agnar 27.12.2026: „auka flipa á alla company profiles, sem heitir Glósur … eitt svoldið öflugt glósuskjal, skoðunarmaðurinn fer þarna
 * og er að sjá ýmislegt sem þyrfti að gera, tækifæri, attacha myndir“ · „svipað og google/docs, word, geta breytt stærð letur, gera bold,
 * attach mynd sem sýnir thumbnail en geta stækkað og downloadað í fullri stærð“ · „láta það sýna línur eða grid, svissað á milli excel view
 * og word view eða hafa það sitthvort skjalið, innaní glósum“.
 *
 * HVAÐ: eigið skjalasafn á hverju fyrirtæki. Skjal = ritill (contenteditable), Tafla = reiknitafla með formúlum. Smellt á milli þeirra.
 *   Ekki sama og 361 (vettvangsathuganir): þar er einn fastur gátlisti á ári inni í úttektinni; hér er autt blað.
 *   OfficeCraft í Kjarna er ekki notað: það er heilt WASM-forrit á öðru léni, of þungt í flipa í síma og geymir skjölin annars staðar.
 *
 * GÖGN: public.fyrirtaeki_glosur (ein röð á skjal). utgafa hækkar í kveikju; við uppfærum með `utgafa = sú sem við lásum`. Hafi annar vistað
 *   á meðan verður okkar texti að EIGIN skjali („… (mitt eintak)“) og hinn stendur óbreyttur: enginn skrifar yfir annan.
 *   Sjálfvirk vistun 0,9 sek. eftir innslátt. localStorage geymir AÐEINS óvistuð drög (netlaus kjallari) og þau hverfa um leið og þjónninn svarar.
 * MYNDIR: lokuð fata `glosur`: <fid>/<slembi>.<ending> = frummynd óbreytt, <fid>/<slembi>_t.jpg = smámynd. Skjalið ber aðeins slóðina (data-gl).
 *   Mynd sem tekin er úr skjali er ekki eytt úr fötunni.
 * ÖRYGGI: allt html fer um hreinsa() (leyfislisti) við lestur, vistun og límingu, svo límdur kóði keyrir aldrei.
 * Public: window.Glosur. Atburður: 'gl593:uppfaert' (500 uppfærir flipann).
 * ================================================================================================================ */
(() => {
  const rot = typeof window === 'undefined' ? globalThis : window;
  if (rot.__gl593) return;
  rot.__gl593 = true;

  /* ── REIKNITAFLA (hrein föll, prófuð í test/glosur.test.cjs) ─────────────────────────────────────────────── */
  const HAM_R = 300, HAM_K = 26;
  const kol = (i) => String.fromCharCode(65 + i);
  const reitur = (r, k) => kol(k) + (r + 1);
  const urReit = (s) => { const m = /^([A-Z])(\d{1,3})$/.exec(s); return m ? { r: +m[2] - 1, k: m[1].charCodeAt(0) - 65 } : null; };
  // „1.234,5“ og „1234.5“ → tala; annað (kennitölur með bandstriki, texti, „007“) → null
  function tala(s) {
    if (typeof s === 'number') return isFinite(s) ? s : null;
    s = String(s == null ? '' : s).trim().replace(/\s*kr\.?$/i, '').replace(/\u00a0/g, '');
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return +s.replace(/\./g, '').replace(',', '.');
    if (/^-?(0|[1-9]\d*)([.,]\d+)?$/.test(s)) return +s.replace(',', '.');
    return null;
  }
  function snid(n) {
    const a = Math.round((n + Number.EPSILON) * 100) / 100, h = String(Math.abs(a)).split('.');
    if (/e/.test(h[0])) return String(a);
    return (a < 0 ? '-' : '') + h[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (h[1] ? ',' + h[1] : '');
  }
  const FOLL = {
    SUM: (a) => a.reduce((x, y) => x + y, 0), COUNT: (a) => a.length,
    AVERAGE: (a) => { if (!a.length) throw new Error('#DEILT0'); return a.reduce((x, y) => x + y, 0) / a.length; },
    MIN: (a) => a.length ? Math.min(...a) : 0, MAX: (a) => a.length ? Math.max(...a) : 0,
    ROUND: (a) => { const p = Math.pow(10, a[1] || 0); return Math.round(a[0] * p) / p; },
  };
  FOLL.SUMMA = FOLL.SUM; FOLL['MEÐALTAL'] = FOLL.AVERAGE; FOLL.FJÖLDI = FOLL.COUNT;
  function gildi(t, ref, slod) {   // → tala | texti; kastar '#…' við villu
    const c = (t.c || {})[ref], v = c && c.v != null ? String(c.v) : '';
    if (v[0] !== '=') { const n = tala(v); return n == null ? v : n; }
    slod = slod || [];
    if (slod.indexOf(ref) >= 0) throw new Error('#HRINGUR');
    return formula(t, v.slice(1), slod.concat(ref));
  }
  function formula(t, texti, slod) {
    const re = /\s*(?:(\d+(?:[.,]\d+)?)|([A-ZÁÐÉÍÓÚÝÞÆÖ]+)(\d{1,3})?|([-+*/():;,]))/y, tk = [], s = texti.toUpperCase().trimEnd();
    let m; re.lastIndex = 0;
    while (re.lastIndex < s.length) {
      m = re.exec(s); if (!m) throw new Error('#VILLA');
      if (m[1]) tk.push({ n: +m[1].replace(',', '.') }); else if (m[2]) tk.push(m[3] ? { r: m[2] + m[3] } : { f: m[2] }); else tk.push({ o: m[4] });
    }
    let i = 0;
    const o = (x) => tk[i] && tk[i].o === x, taka = (x) => { if (!o(x)) throw new Error('#VILLA'); i++; };
    const sem = (ref) => { if (!urReit(ref)) throw new Error('#VILLA'); const g = gildi(t, ref, slod); if (g === '') return 0; if (typeof g !== 'number') throw new Error('#VILLA'); return g; };
    const summa = () => { let a = lidur(); while (o('+') || o('-')) { const p = tk[i++].o, b = lidur(); a = p === '+' ? a + b : a - b; } return a; };
    const lidur = () => { let a = thattur(); while (o('*') || o('/')) { const p = tk[i++].o, b = thattur(); if (p === '/' && b === 0) throw new Error('#DEILT0'); a = p === '*' ? a * b : a / b; } return a; };
    const thattur = () => {
      if (o('-')) { i++; return -thattur(); } if (o('+')) { i++; return thattur(); }
      if (o('(')) { i++; const a = summa(); taka(')'); return a; }
      const x = tk[i++]; if (!x) throw new Error('#VILLA');
      if (x.n != null) return x.n; if (x.r) return sem(x.r);
      if (x.f) {
        const F = FOLL[x.f]; if (!F) throw new Error('#VILLA');
        taka('('); const a = [];
        while (!o(')')) {
          if (tk[i] && tk[i].r && tk[i + 1] && tk[i + 1].o === ':') {
            const p = urReit(tk[i].r), q = tk[i + 2] && tk[i + 2].r && urReit(tk[i + 2].r); if (!p || !q) throw new Error('#VILLA'); i += 3;
            for (let r = Math.min(p.r, q.r); r <= Math.max(p.r, q.r); r++) for (let k = Math.min(p.k, q.k); k <= Math.max(p.k, q.k); k++) { const g = gildi(t, reitur(r, k), slod); if (typeof g === 'number') a.push(g); }
          } else a.push(summa());
          if (o(';') || o(',')) i++; else if (!o(')')) throw new Error('#VILLA');
        }
        taka(')'); return F(a);
      }
      throw new Error('#VILLA');
    };
    const ut = summa(); if (i < tk.length || !isFinite(ut)) throw new Error('#VILLA');
    return ut;
  }
  function syna(t, ref) {
    const c = (t.c || {})[ref], v = c && c.v != null ? String(c.v) : '';
    if (v[0] !== '=' || v.length < 2) return v;
    try { const g = gildi(t, ref); return typeof g === 'number' ? snid(g) : g; } catch (e) { return /^#/.test(e.message) ? e.message : '#VILLA'; }
  }
  const erTala = (t, ref) => { try { return typeof gildi(t, ref) === 'number'; } catch (_) { return false; } };
  const radaJson = (x) => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, q) => { a[q] = v[q]; return a; }, {}) : v);
  const SLOD = /^\d+\/[0-9a-f]{16}\.(jpg|png|webp|gif)$/, LIT = /^(#[0-9a-f]{3,8}|rgba?\([\d., %]+\)|[a-z]+)$/i;
  // Taflan af þjóni eða úr drögum: aðeins þekktir lyklar og leyfð gildi fara í DOM
  function taflaUr(x) {
    x = x && typeof x === 'object' ? x : {};
    const ut = { r: Math.min(HAM_R, Math.max(5, +x.r || 30)), k: Math.min(HAM_K, Math.max(2, +x.k || 8)), c: {}, b: {} };
    Object.keys(x.c || {}).forEach((ref) => {
      const p = urReit(ref), c = x.c[ref]; if (!p || p.r >= ut.r || p.k >= ut.k || !c) return;
      const n = {};
      if (c.v != null && c.v !== '') n.v = String(c.v).slice(0, 5000);
      if (c.b) n.b = 1; if (c.i) n.i = 1; if (c.u) n.u = 1;
      if (+c.s >= 8 && +c.s <= 72) n.s = +c.s;
      if (/^(left|center|right)$/.test(c.h)) n.h = c.h;
      if (c.l && LIT.test(c.l)) n.l = c.l; if (c.g && LIT.test(c.g)) n.g = c.g;
      if (SLOD.test(c.m)) { n.m = c.m; if (c.mn) n.mn = String(c.mn).slice(0, 120); }
      if (/^[0-9a-f]{16}$/.test(c.up)) n.up = c.up;
      if (Object.keys(n).length) ut.c[ref] = n;
    });
    Object.keys(x.b || {}).forEach((k) => { if (+k >= 0 && +k < HAM_K && +x.b[k] >= 40) ut.b[k] = Math.min(900, Math.round(+x.b[k])); });
    return ut;
  }
  if (typeof document === 'undefined') { rot.Glosur = { tala, snid, syna, gildi, taflaUr, radaJson, reitur, urReit }; return; }

  /* ── HJÁLPARFÖLL ────────────────────────────────────────────────────────────────────────────────────────── */
  const ID = '_gl593', TAFLA = 'fyrirtaeki_glosur', FATA = 'glosur', DROG = 'glosur_drog_v1', DALKAR = 'id,fyrirtaeki_id,tegund,titill,html,tafla,grunnur,ogert,utgafa,breytt_af,updated_at';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif', MONO = '"JetBrains Mono",ui-monospace,monospace';
  const STAERDIR = [12, 14, 16, 18, 20, 24, 32, 44], LITIR = [['#11141c', 'Svart'], ['#b01818', 'Rautt'], ['#16703a', 'Grænt'], ['#1b4f8f', 'Blátt'], ['#8a5a00', 'Gulbrúnt']];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SB = () => (window.DB && window.DB.sb) || null;
  const toast = (m) => { if (window.Toast && Toast.show) Toast.show(m); };
  const notandi = () => { try { return (window.BordStarfsmadur && BordStarfsmadur.innskradur && BordStarfsmadur.innskradur()) || (window.Flokkun && Flokkun.notandi && Flokkun.notandi()) || (window.Auth && Auth.user && Auth.user.name) || 'Slökkvitæki'; } catch (_) { return 'Slökkvitæki'; } };
  const opidFid = () => { const n = parseInt(window._currentCompanyId != null ? window._currentCompanyId : (window.Companies && Companies.currentId), 10); return isFinite(n) && n > 0 ? n : null; };
  const slembi = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
  const uuid = () => { const a = crypto.getRandomValues(new Uint8Array(16)); a[6] = (a[6] & 15) | 64; a[8] = (a[8] & 63) | 128; const h = Array.from(a, (b) => b.toString(16).padStart(2, '0')).join(''); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20); };
  const bida = (ms) => new Promise((r) => setTimeout(r, ms));
  const klukka = (iso) => { const d = new Date(iso); if (isNaN(d)) return ''; const p = (n) => String(n).padStart(2, '0'), i = new Date(); return (d.toDateString() === i.toDateString() ? '' : p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' ') + 'kl. ' + p(d.getHours()) + ':' + p(d.getMinutes()); };

  /* ── HREINSUN: leyfislisti ─────────────────────────────────────────────────────────────────────────────── */
  const LEYFT = new Set('P DIV BR B STRONG I EM U S STRIKE SPAN FONT H1 H2 H3 UL OL LI BLOCKQUOTE A HR TABLE TBODY THEAD TR TD TH'.split(' '));
  const HENT = new Set('SCRIPT STYLE IFRAME OBJECT EMBED TEMPLATE NOSCRIPT SVG MATH HEAD TITLE META LINK BUTTON INPUT SELECT TEXTAREA VIDEO AUDIO CANVAS'.split(' '));
  const STILL = { 'font-size': /^\d{1,3}(\.\d+)?(px|pt)$/, 'line-height': /^\d{2}px$/, 'font-weight': /^(bold|normal|[1-9]00)$/, 'font-style': /^(italic|normal)$/, 'text-decoration-line': /^[a-z -]+$/, 'text-align': /^(left|center|right)$/, color: LIT, 'background-color': LIT };
  function hreinsa(html, limt) {   // limt = límt að utan: litir falla (hvítt letur af dökkri síðu sæist ekki)
    const inn = new DOMParser().parseFromString('<body>' + String(html || '') + '</body>', 'text/html').body, ut = document.implementation.createHTMLDocument('');
    const ganga = (fra, til) => {
      fra.childNodes.forEach((n) => {
        if (n.nodeType === 3) { til.appendChild(ut.createTextNode(n.data)); return; }
        if (n.nodeType !== 1) return;
        const T = n.tagName.toUpperCase();
        if (HENT.has(T)) return;
        if (T === 'IMG') {
          const p = n.getAttribute('data-gl'), u = n.getAttribute('data-upp'); if (!SLOD.test(p || '') && !/^[0-9a-f]{16}$/.test(u || '')) return;
          const e = ut.createElement('img'); if (SLOD.test(p || '')) e.setAttribute('data-gl', p); else e.setAttribute('data-upp', u);
          const st = n.getAttribute('data-st'); if (/^[slm]$/.test(st || '')) e.setAttribute('data-st', st);
          const nf = n.getAttribute('data-nafn'); if (nf) e.setAttribute('data-nafn', nf.slice(0, 120));
          e.setAttribute('alt', 'Mynd í glósu'); til.appendChild(e); return;
        }
        if (!LEYFT.has(T)) { ganga(n, til); return; }
        const e = ut.createElement(T.toLowerCase());
        Object.keys(STILL).forEach((k) => {
          if (limt && /color/.test(k)) return;
          const v = n.style.getPropertyValue(k); if (v && !n.style.getPropertyPriority(k) && STILL[k].test(v) && v !== 'transparent') e.style.setProperty(k, v);   // !important = skrifað af birtuskanna, ekki notanda
        });
        if (T === 'FONT' && !limt && LIT.test(n.getAttribute('color') || '')) e.style.color = n.getAttribute('color');
        if (T === 'UL' && n.classList.contains('gl-gat')) e.className = 'gl-gat';
        if (T === 'LI' && n.getAttribute('data-lokid') === '1') e.setAttribute('data-lokid', '1');
        if (T === 'A') { const h = n.getAttribute('href') || ''; if (/^(https?:|mailto:|tel:)/i.test(h)) { e.setAttribute('href', h); e.setAttribute('target', '_blank'); e.setAttribute('rel', 'noopener noreferrer'); } }
        if (/^T[DH]$/.test(T)) ['colspan', 'rowspan'].forEach((k) => { const v = n.getAttribute(k); if (/^\d{1,2}$/.test(v || '')) e.setAttribute(k, v); });
        ganga(n, e); til.appendChild(e);
      });
    };
    ganga(inn, ut.body);
    return ut.body.innerHTML;
  }

  /* ── GÖGN ───────────────────────────────────────────────────────────────────────────────────────────────── */
  const _f = new Map();   // fid → { t, skjol, val, villa }
  const urRod = (r) => ({ id: r.id, fid: +r.fyrirtaeki_id, tegund: r.tegund, titill: r.titill || '', html: hreinsa(r.html || ''), tafla: r.tegund === 'tafla' ? taflaUr(r.tafla) : null, grunnur: r.grunnur, ogert: r.ogert || 0, utgafa: r.utgafa, breytt_af: r.breytt_af, updated_at: r.updated_at });
  const nytt = (fid, tegund, titill) => ({ id: uuid(), fid, tegund, titill, html: '', tafla: tegund === 'tafla' ? taflaUr({}) : null, grunnur: tegund === 'tafla' ? 'rudur' : 'autt', ogert: 0, utgafa: 0, ny: true });
  const anUpp = (s) => s.replace(/<img[^>]*data-upp="[^"]*"[^>]*>/g, '');
  function skrif(d) {
    let tafla = null;
    if (d.tafla) { tafla = JSON.parse(JSON.stringify(d.tafla)); Object.keys(tafla.c).forEach((k) => { delete tafla.c[k].up; if (!Object.keys(tafla.c[k]).length) delete tafla.c[k]; }); }
    return { titill: d.titill.slice(0, 200), html: d.tegund === 'skjal' ? anUpp(d.html) : null, tafla, grunnur: d.grunnur, ogert: d.ogert, breytt_af: notandi() };
  }
  const eins = (a, b) => a.titill === b.titill && (a.html || '') === (b.html || '') && a.grunnur === b.grunnur && radaJson(a.tafla) === radaJson(b.tafla);
  function stada(fid) { const g = _f.get(+fid); if (!g || !g.skjol) return null; const L = g.skjol.filter((d) => !d.ny); return { n: L.length, ogert: L.reduce((a, d) => a + (d.ogert || 0), 0) }; }
  const tilkynna = (fid) => { try { document.dispatchEvent(new CustomEvent('gl593:uppfaert', { detail: { fid } })); } catch (_) {} };

  // Óvistuð drög — aðeins þar til þjónninn hefur svarað
  const drogLesa = () => { try { return JSON.parse(localStorage.getItem(DROG) || '{}') || {}; } catch (_) { return {}; } };
  const drogSkrifa = (o) => { try { if (Object.keys(o).length) localStorage.setItem(DROG, JSON.stringify(o)); else localStorage.removeItem(DROG); } catch (e) { console.warn('[594] drög', e && e.message); } };
  const geymaDrog = (d) => { const o = drogLesa(); o[d.id] = Object.assign(skrif(d), { fid: d.fid, tegund: d.tegund, utgafa: d.utgafa, ny: !!d.ny }); drogSkrifa(o); };
  const hendaDrogum = (id) => { const o = drogLesa(); if (o[id]) { delete o[id]; drogSkrifa(o); } };

  async function lesa(fid) {
    const sb = SB(); if (!sb) throw new Error('ekkert samband');
    const r = await sb.from(TAFLA).select(DALKAR).eq('fyrirtaeki_id', fid).is('eytt_at', null).order('created_at', { ascending: true }); if (r.error) throw r.error;
    return (r.data || []).map(urRod);
  }
  function sameina(fid, L) {   // það sem er óvistað hér stendur; annað kemur af þjóninum
    const g = _f.get(fid) || { skjol: [] }, gomul = new Map((g.skjol || []).map((d) => [d.id, d])), breytt = [];
    const ut = L.map((n) => {
      const d = gomul.get(n.id); if (!d) return n;
      gomul.delete(n.id);
      if (d.ohreint || d.vistar || d.upp > 0 || d.utgafa >= n.utgafa) return d;
      Object.assign(d, n); breytt.push(d.id); return d;
    });
    gomul.forEach((d) => { if (d.ny || d.ohreint || d.vistar) ut.push(d); });
    const O = drogLesa();
    Object.keys(O).forEach((id) => {
      const o = O[id]; if (+o.fid !== fid || (g.skjol || []).some((d) => d.id === id && (d.ohreint || d.vistar))) return;
      const o2 = { titill: o.titill || '', html: hreinsa(o.html || ''), tafla: o.tafla ? taflaUr(o.tafla) : null, grunnur: o.grunnur, ogert: o.ogert || 0 };
      const d = ut.find((x) => x.id === id);
      if (d && eins(skrif(d), o2)) { hendaDrogum(id); return; }
      if (d && d.utgafa === o.utgafa) { Object.assign(d, o2); merkja(d); return; }
      if (d) { hendaDrogum(id); const e = Object.assign(nytt(fid, o.tegund, ''), o2, { titill: (o2.titill + ' (mitt eintak)').slice(0, 200) }); ut.push(e); merkja(e); return; }
      if (o.ny) { const e = Object.assign(nytt(fid, o.tegund, ''), o2, { id }); ut.push(e); merkja(e); } else hendaDrogum(id);   // skjalinu var eytt annars staðar
    });
    g.skjol = ut; g.t = Date.now(); g.villa = null;
    if (!ut.some((d) => d.id === g.val)) g.val = ut.length ? ut.slice().sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))[0].id : null;
    if (!g.val) { const d = nytt(fid, 'skjal', 'Glósur'); ut.push(d); g.val = d.id; }   // autt blað bíður; röðin verður til við fyrsta staf
    _f.set(fid, g);
    return breytt;
  }

  /* ── VISTUN ─────────────────────────────────────────────────────────────────────────────────────────────── */
  function merkja(d) { d.ohreint = true; d.sidast = Date.now(); clearTimeout(d.timi); d.timi = setTimeout(() => vista(d), 900); stadaTexti(d); }
  function vista(d) {
    clearTimeout(d.timi);
    if (d.vistar) return d.vistar;
    if (!d.ohreint) return Promise.resolve();
    d.vistar = (async () => {
      try {
        while (d.ohreint) { lesaUrDom(d); d.ohreint = false; geymaDrog(d); await skrifa(d); }
        hendaDrogum(d.id); d.villa = null; d.bilun = 0;
      } catch (e) {
        console.warn('[594] vistun', (e && e.message) || e); d.ohreint = true; d.villa = (e && e.message) || String(e); d.bilun = (d.bilun || 0) + 1;
        d.timi = setTimeout(() => vista(d), Math.min(60000, 4000 * d.bilun));
      }
    })().finally(() => { d.vistar = null; stadaTexti(d); flipar(d.fid); tilkynna(d.fid); });
    stadaTexti(d);
    return d.vistar;
  }
  async function skrifa(d) {
    const sb = SB(); if (!sb) throw new Error('ekkert samband');
    const s = skrif(d), taka = (r) => { d.utgafa = r.utgafa; d.updated_at = r.updated_at; d.breytt_af = s.breytt_af; d.ny = false; };
    if (d.ny) {
      const r = await sb.from(TAFLA).insert(Object.assign({ id: d.id, fyrirtaeki_id: d.fid, tegund: d.tegund, hofundur: s.breytt_af }, s)).select('utgafa,updated_at');
      if (!r.error) { taka(r.data[0]); return; }
      if (r.error.code !== '23505') throw r.error;   // 23505: fyrra svar týndist, röðin er komin
      d.ny = false; d.utgafa = 1;
    }
    const r = await sb.from(TAFLA).update(s).eq('id', d.id).eq('utgafa', d.utgafa).is('eytt_at', null).select('utgafa,updated_at');
    if (r.error) throw r.error;
    if (r.data.length) { taka(r.data[0]); return; }
    const q = await sb.from(TAFLA).select(DALKAR + ',eytt_at').eq('id', d.id); if (q.error) throw q.error;
    const x = q.data[0], hinn = x && !x.eytt_at ? urRod(x) : null;
    if (hinn && eins(skrif(hinn), s)) { taka(x); return; }
    // Annar vistaði (eða eyddi) á meðan: okkar texti heldur áfram sem eigið skjal, hins stendur óbreytt
    const g = _f.get(d.fid), gamalt = d.id; d.id = uuid(); d.ny = true; d.utgafa = 0; d.ohreint = true;
    if (hinn) { d.titill = (d.titill + ' (mitt eintak)').slice(0, 200); if (g) g.skjol.splice(g.skjol.indexOf(d), 0, hinn); }
    if (g && g.val === gamalt) { g.val = d.id; const t = document.querySelector('#' + ID + ' .gl-titill'); if (t) t.value = d.titill; }
    hendaDrogum(gamalt);
    toast(hinn ? (hinn.breytt_af || 'Einhver') + ' breytti skjalinu á sama tíma. Þinn texti er í „' + d.titill + '“.' : 'Skjalinu var eytt á annarri vél. Þinn texti er geymdur í nýju skjali.');
  }
  const ollSkjol = () => { const L = []; _f.forEach((g) => (g.skjol || []).forEach((d) => L.push(d))); return L; };
  function skola() { ollSkjol().forEach((d) => { if (d.ohreint) { lesaUrDom(d); geymaDrog(d); vista(d); } }); }
  addEventListener('pagehide', skola);
  addEventListener('online', () => ollSkjol().forEach((d) => { if (d.ohreint) vista(d); }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) skola(); else ferskt(); });

  /* ── MYNDIR ─────────────────────────────────────────────────────────────────────────────────────────────── */
  const _url = new Map(), _bid = new Map();   // slóð → {u,t} · upphleðsla → {u, reyna}
  const smaSlod = (p) => p.replace(/\.\w+$/, '_t.jpg');
  async function minnka(skra, mest, gaedi) {
    let m; try { m = await createImageBitmap(skra, { imageOrientation: 'from-image' }); } catch (_) { throw new Error('Ekki er hægt að lesa myndina „' + (skra.name || '') + '“'); }
    const s = Math.min(1, mest / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(m.width * s)); c.height = Math.max(1, Math.round(m.height * s));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(m, 0, 0, c.width, c.height); if (m.close) m.close();
    return new Promise((ok, nei) => c.toBlob((b) => b ? ok(b) : nei(new Error('Ekki tókst að minnka myndina')), 'image/jpeg', gaedi));
  }
  const END = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
  async function setjaMyndir(d, skrar) {
    for (const f of skrar) {
      if (!/^image\//.test(f.type)) { toast('Aðeins er hægt að setja inn myndir'); continue; }
      let sma, stor = f;
      try { sma = await minnka(f, 900, 0.8); if (!END[f.type]) stor = await minnka(f, 8000, 0.92); } catch (e) { toast(e.message); continue; }
      if (stor.size > 40 * 1048576) { toast('Myndin er stærri en 40 MB'); continue; }
      const u = slembi(), nafn = (f.name && !/^image\.\w+$/.test(f.name) ? f.name : 'mynd.' + (END[stor.type] || 'jpg')).slice(0, 120);
      _bid.set(u, { u: URL.createObjectURL(sma) });
      if (d.tegund === 'tafla') { aminna(d); const c = d.tafla.c[d.valinn || 'A1'] = d.tafla.c[d.valinn || 'A1'] || {}; delete c.m; c.up = u; c.mn = nafn; teiknaReiti(d); }
      else setjaInn(d, '<img data-upp="' + u + '" data-st="m" data-nafn="' + esc(nafn) + '" alt="Mynd í glósu">&nbsp;');
      d.upp = (d.upp || 0) + 1; stadaTexti(d);
      hlada(d, u, stor, sma).catch((e) => console.warn('[594] mynd', e));
    }
  }
  async function hlada(d, u, stor, sma) {
    const p = d.fid + '/' + slembi() + '.' + (END[stor.type] || 'jpg');
    for (let n = 0; ; n++) {
      try {
        const S = SB().storage.from(FATA), til = async (s, b, t) => { const r = await S.upload(s, b, { contentType: t, upsert: false }); if (r.error && !/exists|duplicate/i.test(r.error.message || '')) throw r.error; };
        await Promise.all([til(p, stor, stor.type), til(smaSlod(p), sma, 'image/jpeg')]);
        break;
      } catch (e) {
        console.warn('[594] upphleðsla', (e && e.message) || e); d.myndvilla = true; stadaTexti(d);
        await Promise.race([bida(Math.min(30000, 2000 * (n + 1))), new Promise((r) => addEventListener('online', r, { once: true }))]);
      }
    }
    d.myndvilla = false; d.upp--; _url.set(smaSlod(p), { u: _bid.get(u).u, t: Infinity });
    if (d.tafla) Object.keys(d.tafla.c).forEach((k) => { const c = d.tafla.c[k]; if (c.up === u) { delete c.up; c.m = p; } });
    else {
      const e = ritill(d), i = e && e.querySelector('img[data-upp="' + u + '"]');
      if (i) { i.setAttribute('data-gl', p); i.removeAttribute('data-upp'); } else d.html = d.html.replace('data-upp="' + u + '"', 'data-gl="' + p + '"');
    }
    if (d.tafla) teiknaReiti(d);
    merkja(d);
  }
  async function fyllaMyndir(sec) {
    const els = [...sec.querySelectorAll('img[data-gl],img[data-upp]')], vantar = new Set();
    const setja = () => els.forEach((e) => {
      const b = e.getAttribute('data-upp'), x = b ? _bid.get(b) : _url.get(smaSlod(e.getAttribute('data-gl')));
      if (x && x.u) { if (e.getAttribute('src') !== x.u) e.src = x.u; } else if (b) e.remove();   // upphleðsla sem dó með fyrri síðu
    });
    els.forEach((e) => { const p = e.getAttribute('data-gl'); if (p) { const x = _url.get(smaSlod(p)); if (!x || x.t < Date.now()) vantar.add(smaSlod(p)); } });
    setja(); if (!vantar.size || !SB()) return;
    try {
      const r = await SB().storage.from(FATA).createSignedUrls([...vantar], 3600); if (r.error) throw r.error;
      (r.data || []).forEach((q) => { if (q.signedUrl) _url.set(q.path, { u: q.signedUrl, t: Date.now() + 3300000 }); }); setja();
    } catch (e) { console.warn('[594] myndir', (e && e.message) || e); }
  }
  async function staekka(d, slod, nafn, fjarlaegja, breyta) {
    const x = document.createElement('dialog'); x.id = ID + '-mynd'; css();
    x.innerHTML = '<div class="hs"><strong>' + esc(nafn || 'Mynd') + '</strong>' + (breyta ? '<span class="gl-hopur" role="group" aria-label="Stærð í skjali"><button type="button" data-st="s">Lítil</button><button type="button" data-st="m">Miðlungs</button><button type="button" data-st="l">Stór</button></span>' : '') +
      '<button type="button" data-x="saekja">Sækja í fullri stærð</button><button type="button" data-x="burt">Taka úr skjali</button><button type="button" data-x="loka">Loka</button></div><div class="mb"><img alt="' + esc(nafn || 'Mynd') + '" title="Smelltu til að sjá myndina í raunstærð"></div>';
    const i = x.querySelector('img'), s = _url.get(smaSlod(slod)); if (s) i.src = s.u;
    document.body.appendChild(x); x.showModal(); x.addEventListener('close', () => x.remove());
    x.addEventListener('click', async (e) => {
      if (e.target === i) { x.classList.toggle('heil'); return; }
      const b = e.target.closest('button'); if (!b) { if (e.target.closest('.mb') || e.target === x) x.close(); return; }
      if (b.dataset.st) { breyta(b.dataset.st); x.close(); return; }
      if (b.dataset.x === 'loka') x.close();
      if (b.dataset.x === 'burt') { fjarlaegja(); x.close(); }
      if (b.dataset.x === 'saekja') {
        const r = await SB().storage.from(FATA).createSignedUrl(slod, 300, { download: nafn || true });
        if (r.error) { toast('Ekki tókst að sækja myndina'); return; }
        const a = document.createElement('a'); a.href = r.data.signedUrl; a.download = nafn || ''; document.body.appendChild(a); a.click(); a.remove();
      }
    });
    const r = await SB().storage.from(FATA).createSignedUrl(slod, 3600); if (!r.error) i.src = r.data.signedUrl; else toast('Ekki náðist í myndina í fullri stærð');
  }

  /* ── RITILL ─────────────────────────────────────────────────────────────────────────────────────────────── */
  const sec_ = () => document.getElementById(ID);
  const virkt = (fid) => { const g = _f.get(fid); return g && g.skjol && g.skjol.find((d) => d.id === g.val); };
  const ritill = (d) => { const s = sec_(), e = s && s.querySelector('.gl-blad'); return e && s.dataset.skjal === d.id ? e : null; };
  let _bil = null;   // síðasta val í ritlinum: fellilisti og skráarval taka fókusinn
  document.addEventListener('selectionchange', () => { const s = getSelection(), e = document.querySelector('#' + ID + ' .gl-blad'); if (e && s.rangeCount && e.contains(s.anchorNode)) { _bil = s.getRangeAt(0).cloneRange(); takkar(); } });
  function fokus(e) {
    const s = getSelection();
    if (s.rangeCount && e.contains(s.anchorNode) && document.activeElement === e) return;
    e.focus({ preventScroll: true }); let r = _bil && e.contains(_bil.startContainer) ? _bil : null;
    if (!r) { r = document.createRange(); r.selectNodeContents(e); r.collapse(false); }
    s.removeAllRanges(); s.addRange(r);
  }
  function skipun(d, c, v) { const e = ritill(d); if (!e) return; fokus(e); document.execCommand('styleWithCSS', false, /color/i.test(c)); document.execCommand(c, false, v); breytt(d); takkar(); }
  function setjaInn(d, h) { const e = ritill(d); if (!e) { d.html += h; merkja(d); return; } fokus(e); document.execCommand('insertHTML', false, h); fyllaMyndir(e); breytt(d); }
  let _stBid = 0;
  function staerd(d, px) { _stBid = px; skipun(d, 'fontSize', '7'); }
  function lagaStaerd(e) {   // execCommand þekkir aðeins 1–7: hnúturinn stendur (bendillinn líka), px kemur í stað size
    e.querySelectorAll('font[size]').forEach((f) => {
      const px = _stBid || 16; f.removeAttribute('size'); f.style.fontSize = px + 'px'; f.style.lineHeight = px > 22 ? '56px' : '';
      f.querySelectorAll('[style]').forEach((q) => { q.style.fontSize = ''; q.style.lineHeight = ''; });
    });
  }
  const gatListi = () => { const s = getSelection(), n = s.anchorNode, e = n && (n.nodeType === 1 ? n : n.parentElement); return e && e.closest('#' + ID + ' .gl-blad ul'); };
  function gatlisti(d) {
    const e = ritill(d); if (!e) return; fokus(e); const u = gatListi();
    if (u) { u.classList.toggle('gl-gat'); breytt(d); return; }
    document.execCommand('insertUnorderedList'); const n = gatListi(); if (n) n.classList.add('gl-gat'); breytt(d);
  }
  function lesaUrDom(d) { const e = d.tegund === 'skjal' && ritill(d); if (!e) return; d.html = hreinsa(e.innerHTML); d.ogert = [...e.querySelectorAll('ul.gl-gat > li')].filter((l) => l.getAttribute('data-lokid') !== '1' && l.textContent.trim()).length; }
  function breytt(d) { const e = ritill(d); if (e) { lagaStaerd(e); e.classList.toggle('tomt', !e.textContent.trim() && !e.querySelector('img,li,table,hr')); } merkja(d); }
  function takkar() {
    const s = sec_(); if (!s || !s.querySelector('.gl-blad')) return;
    const v = (c) => { try { return document.queryCommandState(c); } catch (_) { return false; } };
    s.querySelectorAll('.gl-stika [data-c]').forEach((b) => b.setAttribute('aria-pressed', v(b.dataset.c) ? 'true' : 'false'));
    const n = getSelection().anchorNode, e = n && (n.nodeType === 1 ? n : n.parentElement), l = s.querySelector('[data-s="staerd"]');
    if (e && l && document.activeElement !== l) { const px = Math.round(parseFloat(getComputedStyle(e).fontSize)); l.value = STAERDIR.indexOf(px) >= 0 ? px : ''; }
  }

  /* ── TAFLA ──────────────────────────────────────────────────────────────────────────────────────────────── */
  const val = (d) => { const a = urReit(d.valinn || 'A1') || { r: 0, k: 0 }, b = urReit(d.valTil || '') || a; return { r1: Math.min(a.r, b.r), r2: Math.max(a.r, b.r), k1: Math.min(a.k, b.k), k2: Math.max(a.k, b.k), a }; };
  const hverReitur = (d, f) => { const v = val(d); for (let r = v.r1; r <= v.r2; r++) for (let k = v.k1; k <= v.k2; k++) f(reitur(r, k)); };
  const aminna = (d) => { d.saga = d.saga || []; d.saga.push(JSON.stringify(d.tafla)); if (d.saga.length > 60) d.saga.shift(); d.fram = []; };
  const bordid = (d) => { const s = sec_(); return s && s.dataset.skjal === d.id ? s.querySelector('.gl-tafla') : null; };
  function taflaHtml(d) {
    const t = d.tafla; let h = '<table class="gl-tafla g-' + d.grunnur + '"><colgroup><col style="width:44px">';
    for (let k = 0; k < t.k; k++) h += '<col style="width:' + (t.b[k] || 120) + 'px">';
    h += '</colgroup><thead><tr><th aria-label="Velja allt" data-allt="1"></th>'; for (let k = 0; k < t.k; k++) h += '<th data-k="' + k + '">' + kol(k) + '<i data-breidd="' + k + '"></i></th>';
    h += '</tr></thead><tbody>';
    for (let r = 0; r < t.r; r++) { h += '<tr><th data-r="' + r + '">' + (r + 1) + '</th>'; for (let k = 0; k < t.k; k++) h += '<td data-ref="' + reitur(r, k) + '"></td>'; h += '</tr>'; }
    return h + '</tbody></table>';
  }
  function teiknaReiti(d) {   // aðeins það sem breyttist; reiturinn sem verið er að skrifa í er ósnertur
    const b = bordid(d); if (!b) return; const t = d.tafla, v = val(d), a = reitur(v.a.r, v.a.k);
    b.style.width = (44 + Array.from({ length: t.k }, (_, k) => t.b[k] || 120).reduce((x, y) => x + y, 0)) + 'px';
    b.querySelectorAll('td').forEach((td) => {
      const ref = td.dataset.ref, p = urReit(ref), c = t.c[ref] || {};
      td.classList.toggle('val', p.r >= v.r1 && p.r <= v.r2 && p.k >= v.k1 && p.k <= v.k2); td.classList.toggle('virk', ref === a);
      const st = (c.b ? 'font-weight:700;' : '') + (c.i ? 'font-style:italic;' : '') + (c.u ? 'text-decoration:underline;' : '') + (c.s ? 'font-size:' + c.s + 'px;' : '') + (c.l ? 'color:' + c.l + ';' : '') + (c.g ? 'background-color:' + c.g + ';' : '') + 'text-align:' + (c.h || (erTala(t, ref) ? 'right' : 'left'));
      if (td._st !== st) { td._st = st; td.style.cssText = st; }
      if (td.querySelector('input')) return;
      const h = (c.m ? '<img data-gl="' + c.m + '" alt="Mynd í reit">' : c.up ? '<img data-upp="' + c.up + '" alt="Mynd í reit">' : '') + '<span>' + esc(syna(t, ref)) + '</span>';
      if (td._h !== h) { td._h = h; td.innerHTML = h; }
    });
    const s = sec_(), f = s.querySelector('.gl-fx'), c = t.c[a] || {}; s.querySelector('.gl-ref').textContent = a; if (f && document.activeElement !== f) f.value = c.v || '';
    s.querySelectorAll('.gl-stika [data-c]').forEach((q) => q.setAttribute('aria-pressed', ({ bold: c.b, italic: c.i, underline: c.u }[q.dataset.c]) ? 'true' : 'false'));
    const l = s.querySelector('[data-s="staerd"]'); if (l && document.activeElement !== l) l.value = c.s || 16;
    fyllaMyndir(b);
  }
  function setjaGildi(d, ref, v) { const c = d.tafla.c[ref] || {}; if ((c.v || '') === v) return; aminna(d); if (v) c.v = v.slice(0, 5000); else delete c.v; if (Object.keys(c).length) d.tafla.c[ref] = c; else delete d.tafla.c[ref]; merkja(d); }
  function velja(d, r, k, skrifa_, tilSama) {
    const t = d.tafla; r = Math.max(0, r); k = Math.max(0, Math.min(t.k - 1, k));
    if (r >= t.r) { if (t.r >= HAM_R) r = t.r - 1; else { t.r = Math.min(HAM_R, r + 5); teiknaBlad(d); } }
    if (tilSama) { d.valTil = reitur(r, k); teiknaReiti(d); return; }
    d.valinn = reitur(r, k); d.valTil = null; const b = bordid(d); if (!b) return;
    b.querySelectorAll('td input').forEach((i) => { const td = i.parentNode; td._h = null; i.remove(); });
    teiknaReiti(d);
    const td = b.querySelector('td[data-ref="' + d.valinn + '"]');
    if (skrifa_) {
      const i = document.createElement('input'); i.type = 'text'; i.value = (t.c[d.valinn] || {}).v || ''; i.setAttribute('aria-label', 'Reitur ' + d.valinn); i.autocomplete = 'off'; i.dataset.hreint = '1';
      const sp = td.querySelector('span'); if (sp) sp.remove(); td.appendChild(i); i.focus({ preventScroll: true }); i.select();
    }
    td.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function stillaReiti(d, k, v) {   // v === undefined: víxla eftir virka reitnum
    aminna(d); const x = v === undefined ? !(d.tafla.c[d.valinn || 'A1'] || {})[k] : v;
    hverReitur(d, (ref) => { const c = d.tafla.c[ref] || {}; if (x) c[k] = x === true ? 1 : x; else delete c[k]; if (Object.keys(c).length) d.tafla.c[ref] = c; else delete d.tafla.c[ref]; });
    merkja(d); teiknaReiti(d);
  }
  function limaTafla(d, texti) {
    const L = texti.replace(/\r/g, '').replace(/\n$/, '').split('\n').map((l) => l.split('\t')), a = val(d), t = d.tafla; aminna(d);
    t.r = Math.min(HAM_R, Math.max(t.r, a.r1 + L.length)); t.k = Math.min(HAM_K, Math.max(t.k, a.k1 + Math.max(...L.map((l) => l.length))));
    L.forEach((l, i) => l.forEach((v, j) => { if (a.r1 + i >= t.r || a.k1 + j >= t.k) return; const ref = reitur(a.r1 + i, a.k1 + j), c = t.c[ref] || {}; if (v) c.v = v.slice(0, 5000); else delete c.v; if (Object.keys(c).length) t.c[ref] = c; else delete t.c[ref]; }));
    merkja(d); teiknaBlad(d);
  }
  function afturkalla(d, fram) { const fra = fram ? d.fram : d.saga, til = fram ? (d.saga = d.saga || []) : (d.fram = d.fram || []); if (!fra || !fra.length) return; til.push(JSON.stringify(d.tafla)); d.tafla = taflaUr(JSON.parse(fra.pop())); merkja(d); teiknaBlad(d); }

  /* ── TEIKNING ───────────────────────────────────────────────────────────────────────────────────────────── */
  const T = (p) => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' + p + '</svg>';
  const TAKN = { punktar: T('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>'), tolur: T('<path d="M10 6h10M10 12h10M10 18h10M4 4v5M3 9h2M3 14h3l-3 4h3"/>'), gat: T('<rect x="3" y="4" width="7" height="7" rx="1"/><path d="M4.5 7.5l1.5 1.5 3-3M14 7h7M3 17h18"/>'),
    left: T('<path d="M4 6h16M4 12h10M4 18h13"/>'), center: T('<path d="M4 6h16M7 12h10M5 18h14"/>'), right: T('<path d="M4 6h16M10 12h10M7 18h13"/>'), aftur: T('<path d="M8 5L4 9l4 4M4 9h10a6 6 0 010 11h-3"/>'), fram: T('<path d="M16 5l4 4-4 4M20 9H10a6 6 0 000 11h3"/>'),
    autt: T('<rect x="4" y="4" width="16" height="16" rx="1"/>'), linur: T('<path d="M4 6h16M4 12h16M4 18h16"/>'), rudur: T('<rect x="4" y="4" width="16" height="16"/><path d="M4 12h16M12 4v16"/>') };
  const takki = (attr, heiti, inni, kl) => '<button type="button" ' + attr + ' title="' + heiti + '" aria-label="' + heiti + '"' + (kl ? ' class="' + kl + '"' : '') + '>' + inni + '</button>';
  function stika(d) {
    const tf = d.tegund === 'tafla', ut = [];
    ut.push('<label class="gl-val"><span>Letur</span><select data-s="staerd" aria-label="Leturstærð"><option value="" hidden></option>' + STAERDIR.map((s) => '<option value="' + s + '">' + s + '</option>').join('') + '</select></label>');
    ut.push('<span class="gl-hopur">' + takki('data-c="bold"', 'Feitletrað', '<b>F</b>') + takki('data-c="italic"', 'Skáletrað', '<i>S</i>') + takki('data-c="underline"', 'Undirstrikað', '<u>U</u>') + '</span>');
    ut.push('<label class="gl-val"><span>Litur</span><select data-s="litur" aria-label="Leturlitur">' + LITIR.map((l) => '<option value="' + l[0] + '" style="color:' + l[0] + '">' + l[1] + '</option>').join('') + '</select></label>');
    ut.push('<span class="gl-hopur">' + takki('data-g="gult"', 'Yfirstrika með gulu', '<mark>Gult</mark>') + '</span>');
    if (!tf) ut.push('<span class="gl-hopur">' + takki('data-g="gat"', 'Gátlisti', TAKN.gat) + takki('data-c="insertUnorderedList"', 'Punktalisti', TAKN.punktar) + takki('data-c="insertOrderedList"', 'Tölusettur listi', TAKN.tolur) + '</span>');
    ut.push('<span class="gl-hopur">' + ['left', 'center', 'right'].map((x, i) => takki('data-h="' + x + '"', ['Vinstrijafna', 'Miðja', 'Hægrijafna'][i], TAKN[x])).join('') + '</span>');
    ut.push('<span class="gl-hopur gl-mt"><label class="gl-skra">Taka mynd<input type="file" accept="image/*" capture="environment"></label><label class="gl-skra">Setja inn mynd<input type="file" accept="image/*" multiple></label></span>');
    if (tf) ut.push('<span class="gl-hopur">' + takki('data-g="rod"', 'Bæta við röð', '+ Röð') + takki('data-g="dalkur"', 'Bæta við dálki', '+ Dálkur') + '</span>');
    ut.push('<span class="gl-hopur" role="group" aria-label="Bakgrunnur blaðsins">' + [['autt', 'Autt blað'], ['linur', 'Línur'], ['rudur', 'Rúður']].map((x) => '<button type="button" data-grunnur="' + x[0] + '" title="' + x[1] + '" aria-label="' + x[1] + '" aria-pressed="' + (d.grunnur === x[0]) + '">' + TAKN[x[0]] + '</button>').join('') + '</span>');
    ut.push('<span class="gl-hopur">' + takki('data-g="aftur"', 'Afturkalla', TAKN.aftur) + takki('data-g="fram"', 'Endurtaka', TAKN.fram) + '</span>');
    return ut.join('');
  }
  function flipar(fid) {
    const s = sec_(), g = _f.get(fid); if (!s || +s.dataset.fid !== fid || !g) return;
    const n = s.querySelector('.gl-skjol'); if (!n) return;
    const h = g.skjol.map((d) => '<button type="button" role="tab" data-skjal="' + d.id + '" aria-selected="' + (d.id === g.val) + '">' + (d.tegund === 'tafla' ? TAKN.rudur : TAKN.linur) + '<span>' + esc(d.titill || (d.tegund === 'tafla' ? 'Tafla' : 'Skjal')) + '</span></button>').join('');
    if (n._h !== h) { n._h = h; n.innerHTML = h; }
  }
  function stadaTexti(d) {
    const s = sec_(); if (!s || s.dataset.skjal !== d.id) return; const e = s.querySelector('.gl-stada'); if (!e) return;
    const t = d.villa || d.myndvilla ? (d.myndvilla ? 'Mynd bíður eftir sambandi' : 'Ekkert samband. Glósan er geymd í tækinu og vistast sjálf') : d.upp > 0 ? 'Mynd hleðst upp' : d.ohreint || d.vistar ? 'Vistar' : d.ny ? 'Autt blað' : 'Vistað ' + klukka(d.updated_at) + (d.breytt_af ? ' · ' + d.breytt_af : '');
    if (e.textContent !== t) e.textContent = t; e.classList.toggle('villa', !!(d.villa || d.myndvilla));
  }
  function teiknaBlad(d) {
    const s = sec_(), b = s && s.dataset.skjal === d.id && s.querySelector('.gl-inni'); if (!b) return;
    const aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(b) : null;
    if (d.tegund === 'tafla') { b.innerHTML = '<div class="gl-fxrod"><span class="gl-ref">A1</span><input class="gl-fx" type="text" aria-label="Innihald reits" placeholder="Texti, tala eða formúla, t.d. =SUM(A1:A5)" autocomplete="off"></div><div class="gl-skrun">' + taflaHtml(d) + '</div>'; teiknaReiti(d); }
    else { b.innerHTML = '<div class="gl-blad g-' + d.grunnur + '" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Glósur" spellcheck="false" data-tomt="Skrifaðu hér. Hvað þarf að gera, tækifæri, myndir …">' + d.html + '</div>'; const e = b.firstChild; e.classList.toggle('tomt', !e.textContent.trim() && !e.querySelector('img,li,table,hr')); fyllaMyndir(e); }
    if (aftur) aftur();
  }
  function teikna(fid) {
    const s = sec_(), g = _f.get(fid); if (!s || !g) return;
    if (g.villa && !g.skjol) { s.dataset.skjal = ''; s.innerHTML = '<div class="gl-haus"><span class="h">Glósur</span></div><p class="gl-bil">Ekki náðist í glósurnar. <button type="button" data-g="reyna">Reyna aftur</button></p>'; return; }
    const d = virkt(fid); if (!d) return;
    s.dataset.skjal = d.id; _bil = null;
    s.innerHTML = '<div class="gl-haus"><span class="h">Glósur</span><div class="gl-skjol" role="tablist" aria-label="Skjöl í glósum"></div><span class="gl-nytt"><button type="button" data-nytt="skjal">+ Skjal</button><button type="button" data-nytt="tafla">+ Tafla</button></span></div>' +
      '<div class="gl-topp"><input class="gl-titill" type="text" maxlength="200" aria-label="Heiti skjals" placeholder="Heiti" value="' + esc(d.titill) + '"><span class="gl-stada" role="status"></span><button type="button" class="gl-vista" data-g="vista">Vista</button><button type="button" class="gl-eyda" data-g="eyda">Eyða skjali</button></div>' +
      '<div class="gl-stika" role="toolbar" aria-label="Snið">' + stika(d) + '</div><div class="gl-inni"></div>';
    flipar(fid); teiknaBlad(d); stadaTexti(d);
  }

  /* ── ATBURÐIR ───────────────────────────────────────────────────────────────────────────────────────────── */
  function tengja(s) {
    const D = () => virkt(+s.dataset.fid);
    s.addEventListener('mousedown', (e) => { if (e.target.closest('.gl-stika button')) e.preventDefault(); });   // valið í ritlinum helst
    s.addEventListener('click', async (e) => {
      const d = D(), fid = +s.dataset.fid, b = e.target.closest('button'), g = _f.get(fid);
      if (!b) {
        if (!d) return;
        const i = e.target.closest('img[data-gl]');
        if (i) {
          const p = i.getAttribute('data-gl'), ref = i.closest('td') && i.closest('td').dataset.ref;
          if (d.tegund === 'tafla') staekka(d, p, (d.tafla.c[ref] || {}).mn, () => { aminna(d); const c = d.tafla.c[ref] || {}; delete c.m; delete c.mn; merkja(d); teiknaReiti(d); });
          else staekka(d, p, i.getAttribute('data-nafn'), () => { i.remove(); breytt(d); }, (st) => { i.setAttribute('data-st', st); breytt(d); });
          return;
        }
        const a = e.target.closest('.gl-blad a[href]'); if (a && (e.ctrlKey || e.metaKey)) { window.open(a.href, '_blank', 'noopener'); return; }
        const l = e.target.closest('ul.gl-gat > li');
        if (l && e.target === l && e.clientX - l.getBoundingClientRect().left < 40) { if (l.getAttribute('data-lokid') === '1') l.removeAttribute('data-lokid'); else l.setAttribute('data-lokid', '1'); breytt(d); }
        return;
      }
      if (b.dataset.g === 'reyna') { _f.delete(fid); festa(); return; }
      if (b.dataset.skjal) { if (b.dataset.skjal !== g.val) { skipta(fid, b.dataset.skjal); } return; }
      if (b.dataset.nytt) { const teg = b.dataset.nytt, n = nytt(fid, teg, (teg === 'tafla' ? 'Tafla ' : 'Skjal ') + (g.skjol.filter((x) => x.tegund === teg).length + 1)); g.skjol.push(n); skipta(fid, n.id); merkja(n); const t = s.querySelector('.gl-titill'); t.focus(); t.select(); return; }
      if (!d) return;
      if (b.dataset.c) { const k = { bold: 'b', italic: 'i', underline: 'u' }[b.dataset.c]; if (d.tegund === 'tafla') stillaReiti(d, k); else skipun(d, b.dataset.c); return; }
      if (b.dataset.h) { if (d.tegund === 'tafla') stillaReiti(d, 'h', b.dataset.h); else skipun(d, { left: 'justifyLeft', center: 'justifyCenter', right: 'justifyRight' }[b.dataset.h]); return; }
      if (b.dataset.grunnur) { d.grunnur = b.dataset.grunnur; s.querySelectorAll('[data-grunnur]').forEach((q) => q.setAttribute('aria-pressed', String(q === b))); const n = s.querySelector('.gl-blad,.gl-tafla'); n.classList.remove('g-autt', 'g-linur', 'g-rudur'); n.classList.add('g-' + d.grunnur); merkja(d); return; }
      const q = b.dataset.g;
      if (q === 'gult') { if (d.tegund === 'tafla') stillaReiti(d, 'g', (d.tafla.c[d.valinn || 'A1'] || {}).g ? '' : '#fff0a0'); else { const bg = String(document.queryCommandValue('backColor')).replace(/\s/g, ''); skipun(d, 'backColor', bg === 'rgb(255,240,160)' ? 'transparent' : '#fff0a0'); } }
      if (q === 'gat') gatlisti(d);
      if (q === 'aftur' || q === 'fram') { if (d.tegund === 'tafla') afturkalla(d, q === 'fram'); else skipun(d, q === 'fram' ? 'redo' : 'undo'); }
      if (q === 'rod') { aminna(d); d.tafla.r = Math.min(HAM_R, d.tafla.r + 1); merkja(d); teiknaBlad(d); }
      if (q === 'dalkur') { if (d.tafla.k >= HAM_K) { toast('Taflan er komin í ' + HAM_K + ' dálka'); return; } aminna(d); d.tafla.k++; merkja(d); teiknaBlad(d); }
      if (q === 'vista') { if (d.ny || d.ohreint) { d.ohreint = true; lesaUrDom(d); await vista(d); if (d.ohreint && !d.villa) await vista(d); } toast(d.villa ? 'Ekkert samband. Glósan er geymd í tækinu og vistast sjálf.' : d.upp > 0 ? 'Textinn er vistaður. Mynd er enn að hlaðast upp.' : '✓ Glósan er vistuð'); }
      if (q === 'eyda') eyda(d);
    });
    s.addEventListener('input', (e) => {
      const d = D(); if (!d) return; const t = e.target;
      if (t.classList.contains('gl-titill')) { d.titill = t.value; merkja(d); flipar(d.fid); }
      else if (t.classList.contains('gl-blad')) breytt(d);
      else if (t.classList.contains('gl-fx')) { setjaGildi(d, d.valinn || 'A1', t.value); teiknaReiti(d); }
      else if (t.closest('td')) { delete t.dataset.hreint; const f = s.querySelector('.gl-fx'); setjaGildi(d, t.closest('td').dataset.ref, t.value); f.value = t.value; teiknaReiti(d); }
    });
    s.addEventListener('change', (e) => {
      const d = D(); if (!d) return; const t = e.target;
      if (t.type === 'file') { const L = [...t.files]; t.value = ''; setjaMyndir(d, L); }
      if (t.dataset.s === 'staerd' && t.value) { if (d.tegund === 'tafla') stillaReiti(d, 's', +t.value); else staerd(d, +t.value); }
      if (t.dataset.s === 'litur') { if (d.tegund === 'tafla') stillaReiti(d, 'l', t.value === LITIR[0][0] ? '' : t.value); else skipun(d, 'foreColor', t.value); }
    });
    s.addEventListener('keydown', (e) => {
      const d = D(); if (!d) return; e.stopPropagation();
      const t = e.target;
      if (t.classList.contains('gl-blad')) {
        if (e.key === 'Enter') setTimeout(() => { const n = getSelection().anchorNode, l = n && (n.nodeType === 1 ? n : n.parentElement).closest('li[data-lokid]'); if (l && !l.textContent.trim()) l.removeAttribute('data-lokid'); }, 0);
        if (e.key === 'Tab' && gatListi()) { e.preventDefault(); skipun(d, e.shiftKey ? 'outdent' : 'indent'); }
        return;
      }
      if (d.tegund !== 'tafla' || !(t.classList.contains('gl-fx') || t.closest('td'))) return;
      const v = val(d), iFx = t.classList.contains('gl-fx');
      if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) { e.preventDefault(); afturkalla(d, /y/i.test(e.key) || e.shiftKey); return; }
      if ((e.ctrlKey || e.metaKey) && /^[biu]$/i.test(e.key)) { e.preventDefault(); stillaReiti(d, e.key.toLowerCase()); return; }
      const hreint = !iFx && t.dataset.hreint === '1', fara = (dr, dk, sh) => { e.preventDefault(); if (sh) { const b = urReit(d.valTil || d.valinn || 'A1'); velja(d, Math.min(d.tafla.r - 1, b.r + dr), b.k + dk, false, true); } else velja(d, v.a.r + dr, v.a.k + dk, true); };
      if (e.key === 'Enter') fara(e.shiftKey ? -1 : 1, 0);
      else if (e.key === 'Tab') fara(0, e.shiftKey ? -1 : 1);
      else if (iFx) return;
      else if (e.key === 'ArrowDown') fara(1, 0, e.shiftKey); else if (e.key === 'ArrowUp') fara(-1, 0, e.shiftKey);
      else if (hreint && e.key === 'ArrowRight') fara(0, 1, e.shiftKey); else if (hreint && e.key === 'ArrowLeft') fara(0, -1, e.shiftKey);
      else if (hreint && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); aminna(d); hverReitur(d, (ref) => { const c = d.tafla.c[ref]; if (c) { delete c.v; if (!Object.keys(c).length) delete d.tafla.c[ref]; } }); t.value = ''; merkja(d); teiknaReiti(d); }
    });
    s.addEventListener('paste', (e) => {
      const d = D(), c = e.clipboardData; if (!d || !c) return; const t = e.target;
      const M = [...c.files].filter((f) => /^image\//.test(f.type)), tx = c.getData('text/plain');
      if (t.classList && t.classList.contains('gl-titill')) return;
      if (M.length && !tx.trim()) { e.preventDefault(); setjaMyndir(d, M); return; }
      if (d.tegund === 'tafla') { if (t.closest('td') && /[\t\n]/.test(tx.trim())) { e.preventDefault(); limaTafla(d, tx); } return; }
      if (!t.closest || !(t.nodeType === 1 ? t : t.parentElement).closest('.gl-blad')) return;
      e.preventDefault(); const h = c.getData('text/html');
      if (h) setjaInn(d, hreinsa(h, true)); else { document.execCommand('insertText', false, tx); breytt(d); }
    });
    s.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
    s.addEventListener('drop', (e) => { const L = e.dataTransfer ? [...e.dataTransfer.files] : []; if (!L.length) return; e.preventDefault(); e.stopPropagation(); const d = D(); if (d) setjaMyndir(d, L); });
    let dregid = null;
    s.addEventListener('pointerdown', (e) => {
      const d = D(); if (!d || d.tegund !== 'tafla' || e.button) return; const br = e.target.closest('[data-breidd]'), t = d.tafla;
      if (br) { e.preventDefault(); const k = +br.dataset.breidd, x0 = e.clientX, w0 = t.b[k] || 120, th = br.parentNode.getBoundingClientRect(), z = th.width / w0 || 1; aminna(d);
        const f = (m) => { t.b[k] = Math.max(40, Math.min(900, Math.round(w0 + (m.clientX - x0) / z))); const c = s.querySelectorAll('.gl-tafla col')[k + 1]; c.style.width = t.b[k] + 'px'; teiknaReiti(d); }, u = () => { removeEventListener('pointermove', f); removeEventListener('pointerup', u); removeEventListener('pointercancel', u); merkja(d); };
        addEventListener('pointermove', f); addEventListener('pointerup', u); addEventListener('pointercancel', u); return; }
      const th = e.target.closest('.gl-tafla th');
      if (th) { const k = th.dataset.k, r = th.dataset.r; velja(d, r ? +r : 0, k ? +k : 0, false); d.valTil = reitur(r ? +r : t.r - 1, k ? +k : t.k - 1); teiknaReiti(d); return; }
      const td = e.target.closest('td[data-ref]'); if (!td || e.target.closest('input')) return; const p = urReit(td.dataset.ref);
      if (e.shiftKey) { e.preventDefault(); velja(d, p.r, p.k, false, true); return; }
      if (e.pointerType === 'mouse') { dregid = d; if (!e.target.closest('img')) { e.preventDefault(); velja(d, p.r, p.k, true); } }
    });
    s.addEventListener('click', (e) => { const d = D(), td = e.target.closest && e.target.closest('td[data-ref]'); if (!d || !td || e.target.closest('input,img') || e.shiftKey || d.valTil) return; if (d.valinn !== td.dataset.ref || !td.querySelector('input')) { const p = urReit(td.dataset.ref); velja(d, p.r, p.k, true); } });   // snerting: skrun velur ekki
    s.addEventListener('pointerover', (e) => { if (!dregid || !(e.buttons & 1)) { dregid = null; return; } const td = e.target.closest('td[data-ref]'), d = D(); if (td && d === dregid && td.dataset.ref !== (d.valTil || d.valinn)) { const p = urReit(td.dataset.ref); velja(d, p.r, p.k, false, true); } });
    addEventListener('pointerup', () => { dregid = null; });
    s.addEventListener('copy', (e) => { const d = D(); if (!d || d.tegund !== 'tafla' || !d.valTil) return; const v = val(d), L = []; for (let r = v.r1; r <= v.r2; r++) { const l = []; for (let k = v.k1; k <= v.k2; k++) l.push(syna(d.tafla, reitur(r, k))); L.push(l.join('\t')); } e.clipboardData.setData('text/plain', L.join('\n')); e.preventDefault(); });
    s.addEventListener('focusout', (e) => { const d = D(); if (d && d.ohreint && !s.contains(e.relatedTarget)) vista(d); });
  }
  function skipta(fid, id) { const g = _f.get(fid), d = virkt(fid); if (d && d.ohreint) { lesaUrDom(d); vista(d); } g.val = id; teikna(fid); }
  async function eyda(d) {
    if (!d.ny && !window.confirm('Eyða skjalinu „' + (d.titill || 'án heitis') + '“?')) return;
    clearTimeout(d.timi); if (d.vistar) await d.vistar; d.ohreint = false; clearTimeout(d.timi);
    if (!d.ny) { const r = await SB().from(TAFLA).update({ eytt_at: new Date().toISOString(), breytt_af: notandi() }).eq('id', d.id).select('id'); if (r.error || !r.data.length) { toast('Ekki tókst að eyða skjalinu'); return; } }
    hendaDrogum(d.id); const g = _f.get(d.fid); g.skjol = g.skjol.filter((x) => x !== d); sameina(d.fid, g.skjol.filter((x) => !x.ny)); if (opidFid() === d.fid) teikna(d.fid); tilkynna(d.fid);
  }

  /* ── ÚTLIT (Brunastál C) ────────────────────────────────────────────────────────────────────────────────── */
  function css() {
    if (document.getElementById(ID + '-css')) return;
    const st = document.createElement('style'); st.id = ID + '-css'; const R = 'html body #' + ID, X = 'html body #' + ID + '-mynd';
    const MALM = 'linear-gradient(180deg,#2b313c 0%,#171b24 55%,#0f1219 100%)', SILFUR = 'linear-gradient(180deg,#fdfdfe 0%,#e6e9ee 55%,#d3d8e0 100%)';
    st.textContent = [
      R + '{background:#fff;border-radius:0 0 14px 14px;color:#11141c;font:400 16px/1.4 ' + SANS + ';box-shadow:0 0 0 1px #c3c9d3;container-type:inline-size}',
      R + ' .gl-haus{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;padding:10px 16px;background:' + MALM + '}',
      R + ' .gl-haus .h{font:700 20px/1.1 ' + SANS + '!important;color:#fff!important}',
      R + ' .gl-skjol{display:flex;gap:6px;flex-wrap:wrap;flex:1 1 200px;min-width:0}', R + ' .gl-nytt{display:flex;gap:6px}',
      R + ' button,' + R + ' .gl-skra,' + X + ' button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px!important;min-width:44px!important;padding:0 12px!important;margin:0!important;border:1px solid #aab2bf!important;border-radius:8px!important;background:' + SILFUR + '!important;color:#11141c!important;font:600 15px/1 ' + SANS + '!important;cursor:pointer;box-sizing:border-box;text-shadow:none!important;white-space:nowrap}',
      R + ' .gl-skjol button{max-width:240px;background:rgba(255,255,255,.1)!important;color:#fff!important;border-color:rgba(255,255,255,.28)!important}', R + ' .gl-skjol button span{overflow:hidden;text-overflow:ellipsis;line-height:1.3}', R + ' .gl-skjol button[aria-selected="true"]{background:' + SILFUR + '!important;color:#11141c!important;border-color:#fff!important}',
      R + ' .gl-topp{display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;padding:10px 16px 0}',
      R + ' .gl-titill{flex:1 1 220px;min-width:0;min-height:44px;border:0!important;border-bottom:2px solid transparent!important;background:none!important;color:#11141c!important;font:700 22px/1.2 ' + SANS + '!important;padding:0!important;box-shadow:none!important}', R + ' .gl-titill:hover,' + R + ' .gl-titill:focus{border-bottom-color:#9fb3cc!important}',
      R + ' .gl-stada{font:500 14px ' + SANS + ';color:#4a5261}', R + ' .gl-stada.villa{color:#a01818;font-weight:700}', R + ' .gl-eyda{color:#9a1f1f!important}', R + ' .gl-vista{background:linear-gradient(180deg,#b3202a,#7c1118)!important;border-color:#5a0a0a!important;color:#fff!important;padding:0 22px!important}',
      R + ' .gl-stika{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 16px;background:#eef0f4;border-top:1px solid #d3d8e0;border-bottom:1px solid #c3c9d3;margin-top:8px}',
      R + ' .gl-hopur,' + X + ' .gl-hopur{display:inline-flex}', R + ' .gl-hopur>*,' + X + ' .gl-hopur>*{border-radius:0!important;margin-left:-1px!important}', R + ' .gl-hopur>:first-child,' + X + ' .gl-hopur>:first-child{border-radius:8px 0 0 8px!important;margin-left:0!important}', R + ' .gl-hopur>:last-child,' + X + ' .gl-hopur>:last-child{border-radius:0 8px 8px 0!important}', R + ' .gl-hopur>:only-child{border-radius:8px!important}',
      R + ' .gl-stika button[aria-pressed="true"]{background:' + MALM + '!important;color:#fff!important;border-color:#0f1219!important}', R + ' .gl-stika mark{background:#fff0a0;color:#11141c;padding:3px 5px;border-radius:3px}',
      R + ' .gl-val{display:inline-flex;align-items:center;gap:6px;margin:0;font:600 14px ' + SANS + ';color:#333a47}', R + ' .gl-val select{min-height:44px!important;width:auto!important;border:1px solid #aab2bf!important;border-radius:8px!important;background:#fff!important;color:#11141c!important;font:600 16px ' + SANS + '!important;padding:0 8px!important;margin:0!important}',
      R + ' .gl-skra{position:relative;overflow:hidden}', R + ' .gl-skra input{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:0;cursor:pointer}',
      R + ' :is(button,select,.gl-titill,.gl-fx):focus-visible,' + R + ' .gl-skra:focus-within,' + X + ' button:focus-visible{outline:3px solid #c92a2a!important;outline-offset:1px}',
      R + ' .gl-blad{min-height:560px;padding:28px 32px 84px;outline:0;font:400 16px/28px ' + SANS + ';color:#11141c;overflow-wrap:anywhere;background-color:#fff;border-radius:0 0 14px 14px;background-origin:border-box}',
      R + ' .gl-blad.g-linur{background-image:repeating-linear-gradient(180deg,transparent 0 27px,#cfd8e6 27px 28px)}', R + ' .gl-blad.g-rudur{background-image:repeating-linear-gradient(180deg,transparent 0 27px,#d5dde9 27px 28px),repeating-linear-gradient(90deg,transparent 0 27px,#d5dde9 27px 28px)}',
      R + ' .gl-blad.tomt::before{content:attr(data-tomt);color:#5b6474;float:left;height:0;pointer-events:none}',
      R + ' .gl-blad :is(p,div,ul,ol,h1,h2,h3,blockquote){margin:0}', R + ' .gl-blad h1{font:700 28px/56px ' + SANS + ';color:inherit}', R + ' .gl-blad h2{font:700 22px/28px ' + SANS + ';color:inherit}', R + ' .gl-blad h3{font:700 18px/28px ' + SANS + ';color:inherit}',
      R + ' .gl-blad :is(ul,ol){padding-left:32px}', R + ' .gl-blad ul{list-style:disc}', R + ' .gl-blad ol{list-style:decimal}', R + ' .gl-blad a{color:#1b4f8f;text-decoration:underline}', R + ' .gl-blad :is(td,th){border:1px solid #aab2bf;padding:0 8px}',
      R + ' .gl-blad ul.gl-gat{list-style:none;padding-left:0}', R + ' .gl-blad ul.gl-gat>li{position:relative;padding-left:40px;cursor:text}',
      R + ' .gl-blad ul.gl-gat>li::before{content:"";position:absolute;left:6px;top:3px;width:22px;height:22px;box-sizing:border-box;border:2px solid #4a5261;border-radius:5px;background:#fff;cursor:pointer}', R + ' .gl-blad ul.gl-gat>li[data-lokid="1"]{color:#4a5261;text-decoration:line-through}',
      R + ' .gl-blad ul.gl-gat>li[data-lokid="1"]::before{border-color:#16703a;background:#16703a url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'white\' stroke-width=\'4\'%3E%3Cpath d=\'M5 13l4 4L19 7\'/%3E%3C/svg%3E") center/16px no-repeat}',
      R + ' .gl-blad img{height:196px;width:auto;max-width:100%;object-fit:contain;vertical-align:bottom;border-radius:6px;cursor:zoom-in;margin:0 6px 0 0;background:#eef0f4;min-width:60px}', R + ' .gl-blad img[data-st="s"]{height:112px}', R + ' .gl-blad img[data-st="l"]{height:448px}', R + ' img[data-upp]{opacity:.55;cursor:progress}',
      R + ' .gl-fxrod{display:flex;align-items:center;gap:8px;padding:8px 16px;border-bottom:1px solid #c3c9d3}', R + ' .gl-ref{font:700 14px ' + MONO + ';color:#333a47;min-width:40px}', R + ' .gl-fx{flex:1;min-width:0;min-height:44px;border:1px solid #aab2bf!important;border-radius:8px!important;background:#fff!important;color:#11141c!important;font:500 16px ' + SANS + '!important;padding:0 10px!important}',
      R + ' .gl-skrun{overflow:auto;max-height:70vh;border-radius:0 0 14px 14px}', R + ' .gl-tafla{border-collapse:separate;border-spacing:0;table-layout:fixed;display:table;min-width:0;margin:0;background:#fff}',
      R + ' .gl-tafla th{position:sticky;background:#e6e9ee!important;color:#333a47!important;font:600 13px ' + MONO + '!important;height:34px;padding:0!important;text-align:center!important;border:0!important;border-right:1px solid #c3c9d3!important;border-bottom:1px solid #c3c9d3!important;user-select:none;cursor:pointer}', R + ' .gl-tafla thead th{top:0;z-index:2}', R + ' .gl-tafla tbody th{left:0;z-index:1}', R + ' .gl-tafla thead th:first-child{left:0;z-index:3}',
      R + ' .gl-tafla th i{position:absolute;top:0;right:-7px;width:14px;height:100%;cursor:col-resize;touch-action:none;z-index:1}',
      R + ' .gl-tafla td{height:36px;padding:4px 7px!important;font-size:16px;line-height:1.3;color:#11141c;border:0!important;vertical-align:middle;overflow:hidden;overflow-wrap:anywhere;position:relative;cursor:cell}', R + ' .gl-tafla.g-rudur td{box-shadow:inset -1px -1px 0 #d3d8e0}', R + ' .gl-tafla.g-linur td{box-shadow:inset 0 -1px 0 #d3d8e0}',
      R + ' .gl-tafla td.val{box-shadow:inset 0 0 0 100px rgba(159,179,204,.28)}', R + ' .gl-tafla td.virk{outline:2px solid #c92a2a;outline-offset:-2px}',
      R + ' .gl-tafla td img{display:block;max-width:100%;height:84px;object-fit:contain;cursor:zoom-in;margin:0 0 2px}',
      R + ' .gl-tafla td input{width:100%!important;min-height:28px!important;height:28px!important;margin:0!important;padding:0!important;border:0!important;outline:0!important;box-shadow:none!important;background:transparent!important;color:inherit!important;font:inherit!important;font-size:max(16px,1em)!important;text-align:inherit!important}',
      R + ' .gl-bil{padding:20px 16px;margin:0}',
      X + '{border:0;padding:0;width:min(1400px,96vw);max-width:96vw;height:92vh;max-height:92vh;border-radius:12px;background:#11141c;color:#fff;overflow:hidden}', X + '[open]{display:flex;flex-direction:column}', X + '::backdrop{background:rgba(6,8,12,.78)}',
      X + ' .hs{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 14px;background:' + MALM + '}', X + ' .hs strong{flex:1 1 140px;min-width:0;font:600 16px ' + SANS + ';color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      X + ' .mb{flex:1;min-height:0;overflow:auto;display:flex}', X + ' .mb img{margin:auto;max-width:100%;max-height:100%;object-fit:contain;cursor:zoom-in}', X + '.heil .mb img{max-width:none;max-height:none;cursor:zoom-out}',
      // Sími: blaðið fær plássið. Myndatakkarnir fremst og sniðstikan ein röð sem er dregin til hliðar.
      '@container (max-width:700px){' + R + ' .gl-blad{padding:28px 14px 84px;min-height:70vh}' + R + ' .gl-stika{flex-wrap:nowrap;overflow-x:auto;padding:8px 10px;scrollbar-width:none}' + R + ' .gl-stika>*{flex:none}' + R + ' .gl-mt{order:-1}' + R + ' :is(.gl-haus,.gl-topp,.gl-fxrod){padding-left:10px;padding-right:10px}' +
        R + ' .gl-skjol{flex-wrap:nowrap;overflow-x:auto;flex-basis:100%;order:3;scrollbar-width:none}' + R + ' .gl-skjol button{flex:none}' + R + ' .gl-nytt{margin-left:auto}' + R + ' .gl-titill{flex-basis:100%}' + R + ' .gl-stada{flex:1}}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  /* ── FESTING Á PRÓFÍLINN (sama mynstur og 591) ──────────────────────────────────────────────────────────── */
  const _les = new Map();
  const sest = () => { const s = sec_(); return !!(s && s.offsetParent); };
  function saekja(fid) {
    if (_les.has(fid)) return _les.get(fid);
    const p = lesa(fid).then((L) => sameina(fid, L)).finally(() => _les.delete(fid)); _les.set(fid, p); return p;
  }
  // 28.12.2026 (afköst): currentCSSZoom þvingar stílútreikning allrar síðunnar og var lesið við hverja hnútabreytingu í opnun (0,3–0,5 s).
  // Lesið einu sinni; eftir það sér ResizeObserver um það — þar er stíllinn þegar reiknaður og lesturinn kostar ekkert.
  let _zoom = null, _zoomVakt = false;
  function stillaZoom(main) {
    if (_zoom === null || !window.ResizeObserver) _zoom = main.currentCSSZoom || 1;
    if (!_zoomVakt && window.ResizeObserver) {
      _zoomVakt = true;
      new ResizeObserver(() => { const z = main.currentCSSZoom || 1; if (z === _zoom) return; _zoom = z; requestAnimationFrame(() => stillaZoom(main)); }).observe(main);
    }
    const s = sec_(), zz = _zoom < 0.99 ? String(Math.round(1000 / _zoom) / 1000) : ''; if (s && s.style.zoom !== zz) s.style.zoom = zz;
  }
  async function festa() {
    const main = document.getElementById('companies-main'); if (!main || !main.querySelector(':scope > .co-banner')) return;
    const fid = opidFid(); if (!fid) return;
    css();
    let s = sec_();
    if (!s || s.parentNode !== main) { if (s) { ollSkjol().forEach((d) => { if (d.ohreint) { lesaUrDom(d); vista(d); } }); s.remove(); } s = document.createElement('div'); s.id = ID; s.setAttribute('data-p2t', 'glosur'); tengja(s); main.appendChild(s); }
    // Appið minnkar prófílinn í síma (zoom ~0,75): vegið á móti svo letur og takkar haldi fullri stærð.
    stillaZoom(main);
    if (s.dataset.fid !== String(fid)) {
      const g = virkt(+s.dataset.fid); if (g && g.ohreint) { lesaUrDom(g); vista(g); }
      s.dataset.fid = String(fid); s.dataset.skjal = ''; s.innerHTML = '<div class="gl-haus"><span class="h">Glósur</span></div><p class="gl-bil">Sæki glósur</p>';
      if (_f.get(fid) && _f.get(fid).skjol) teikna(fid);
    }
    const g = _f.get(fid); if (g && g.skjol && Date.now() - g.t < 60000) { if (!s.dataset.skjal) teikna(fid); return; }
    await uppfaera(fid);
  }
  async function uppfaera(fid) {
    let breytt_ = [];
    try { breytt_ = await saekja(fid); } catch (e) { console.warn('[594]', (e && e.message) || e); const g = _f.get(fid) || {}; g.villa = true; g.t = Date.now(); _f.set(fid, g); if (!g.skjol && Object.values(drogLesa()).some((o) => +o.fid === fid)) sameina(fid, []); }
    const s = sec_(); if (!s || opidFid() !== fid || +s.dataset.fid !== fid) return;
    const d = virkt(fid); if (!d || s.dataset.skjal !== d.id || (breytt_ && breytt_.indexOf(d.id) >= 0)) teikna(fid); else flipar(fid);
    tilkynna(fid);
  }
  // Önnur vél gæti hafa skrifað: létt athugun þegar flipinn sést, aldrei undir þeim sem er að skrifa
  async function ferskt() {
    const fid = opidFid(), g = fid && _f.get(fid); if (!g || !g.skjol || document.hidden || !sest()) return;
    const d = virkt(fid); if (d && (d.ohreint || d.vistar || d.upp > 0 || (sec_().contains(document.activeElement) && Date.now() - (d.sidast || 0) < 20000))) return;
    const r = await SB().from(TAFLA).select('id,utgafa').eq('fyrirtaeki_id', fid).is('eytt_at', null); if (r.error) return;
    const her = g.skjol.filter((x) => !x.ny); if (r.data.length !== her.length || r.data.some((x) => { const q = her.find((y) => y.id === x.id); return !q || q.utgafa < x.utgafa; })) await uppfaera(fid);
  }
  setInterval(() => { ferskt().catch(() => {}); }, 40000);
  let _til = 0;
  function vakta() {
    const main = document.getElementById('companies-main'); if (!main) { if (++_til < 60) setTimeout(vakta, 500); return; }
    const MO = window.__NativeMutationObserver || MutationObserver;
    new MO((ms) => { if (ms.some((m) => [...m.addedNodes, ...m.removedNodes].some((n) => n.nodeType === 1 && (n.id !== ID || !n.isConnected)))) festa().catch((e) => console.warn('[594]', e)); }).observe(main, { childList: true });
    festa().catch((e) => console.warn('[594]', e));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vakta); else vakta();

  window.Glosur = { stada, festa, hreinsa, tala, snid, syna, gildi, taflaUr, radaJson, reitur, urReit, version: '593' };
})();
