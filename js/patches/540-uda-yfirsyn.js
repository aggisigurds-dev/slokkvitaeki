/* === 540 — 💦 VATNSÚÐAKERFI: YFIRSÝN YFIR ÁRSFJÓRÐUNGSSKOÐANIR ALLRA KERFA — 29.11.2026 ===================================
 *
 * Agnar 29.11.2026: „Jú það þarf eitthvað vinnuumhverfi í kringum þetta, veit bara ekki hvernig á að halda yfirsýn á þessu.
 * 4× ári. Ef þú getur reynt að finna út úr því."
 *
 * HVAÐ: ein þétt ræma — eitt kerfi per línu — efst á báðum brunakerfissíðunum (Brunakerfisþjónusta #brunakerfi, 147, og
 * Brunakerfi yfirlit #brunakerfi-yfirlit, 272): kerfi sem er „í þjónustu hjá okkur" (stadur_kerfi: kerfi='vatnsudakerfi',
 * til_stadar='ja', þjónustuaðili 'okkar…'), tímabil ársins sem flísar (skoðað · á dagskrá · liðið óskoðað · framundan · fyrir
 * þjónustu), einingar, næsta skoðun, og tveir takkar: „Opna 💦" (prófíllinn, flipinn Vatnsúðakerfi) og „📅 Á dagskrá"
 * (Vikudagskrá 303 opnast forfyllt — tegund Úðakerfisskoðun — og verkið birtist á Dagskrá Þjónustuborðs og Verkborðs).
 * Engin ný síða: tvö kerfi eru í þjónustu (28.11.2026) og ræman er mæld við það; hún er sama tæki og brunakerfið notar.
 *
 * GÖGN (aðeins lesið): stadur_kerfi (kerfi í þjónustu) · fyrirtaeki (nafn, heimilisfang) · AppSettings.vatnsudakerfi_vinnuform
 * (skoðanirnar, 539). Staðan er reiknuð með SÖMU föllum og prófíllinn: window.UdaVinnuform.vfUr / yfirlit (539) — hér er ekkert
 * afrit af þeirri rökfærslu. Ekkert skrifað í stadur_kerfi (audit-flokkun), ekkert í customer_documents (539 á skýrsluröðina).
 * Kerfi sem eru til staðar en ekki hjá okkur (annar þjónustuaðili / óvitað) standa í fótnótu — það eru mögulegir kúnnar.
 *
 * FESTING: EIN RÆMA PER HÝSIL (sömu gögn), sett fremst í #brunakerfi-main (147 skiptir út innerHTML við hverja teikningu) og
 * #_bky-root (272 gerir það sama) — MutationObserver á hverjum hýsli setur HANS ræmu aftur fremst, hlustarar lifa á hnútnum.
 * (Rýni 29.11: einn hnútur á tveimur hýslum endaði alltaf í þeim seinni og vaktararnir toguðu hann á milli sín án enda.)
 * Endurlesið þegar hýsill er sýnilegur og gögnin eldri en 60 s (líka eftir villu — aldrei á hverju tikki), og strax á
 * 'ud539:uppfaert' (vistun í vinnuformi).
 *
 * API: window.UdaYfirlit = { radir (hreint), reload, festa, TEG_DAGSKRA }
 * ================================================================================================================== */
(() => {
  if (window.__ud540) return;
  window.__ud540 = true;

  const ID = '_ud540';
  const KERFI = 'vatnsudakerfi';
  const HOSTS = ['_bky-root', 'brunakerfi-main'];   // 272 · 147
  const TEG_DAGSKRA = 'Úðakerfisskoðun';           // sama heiti og í 303 TYPES / 368 VD_TEG / 420 VD_TEG
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const SERIF = '"Playfair Display",Georgia,serif';
  const BLATT = 'linear-gradient(145deg,#04101c 0%,#0b3350 20%,#176a9e 43%,#2d8ac6 53%,#0b3350 74%,#04101c 100%)';
  const ST_HEITI = { skodad: 'Skoðað', nuna: 'Á dagskrá', lidid: 'Liðið — óskoðað', framundan: 'Framundan', fyrir: 'Fyrir fyrstu skoðun' };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SB = () => (window.DB && window.DB.sb) || null;
  const AS = () => window.AppSettings;
  const UV = () => window.UdaVinnuform || null;
  const toast = (m) => { if (window.Toast && Toast.show) Toast.show(m); };
  const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const idag = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  /* ── HREINT: raðir ræmunnar ─────────────────────────────────────────────────────────────────────────────── */
  // kerfi: stadur_kerfi-raðir (kerfi='vatnsudakerfi') · blob: AppSettings.vatnsudakerfi_vinnuform · co: { fid → {nafn, heimilisfang} }
  // Skilar { okkar: [...], onnur: [...] } — okkar raðað: liðið óskoðað fyrst, svo á dagskrá, svo í lagi; nafn innan hóps.
  function radir(kerfi, blob, co, Y, nu) {
    const uv = UV(); if (!uv) return { okkar: [], onnur: [] };
    blob = blob && typeof blob === 'object' ? blob : {}; co = co || {};
    const okkar = [], onnur = [];
    for (const r of kerfi || []) {
      if (!r || r.til_stadar !== 'ja') continue;
      const fid = +r.fyrirtaeki_id; const c = co[fid] || co[String(fid)] || {};
      if (!uv.erOkkar(r.thjonustuadili)) { onnur.push({ fid, nafn: c.nafn || ('Fyrirtæki ' + fid), adili: String(r.thjonustuadili || '').trim() }); continue; }
      const vf = uv.vfUr(blob[String(fid)], r);
      const y = uv.yfirlit(vf, Y, nu);
      okkar.push({ fid, nafn: c.nafn || ('Fyrirtæki ' + fid), heimilisfang: c.heimilisfang || '', ath: r.athugasemd || '', vinnsla: /vinnslu/i.test(String(r.thjonustuadili || '')),
        tidni: vf.tidni, ein: vf.einingar, fra: vf.fra, tbs: y.tbs, st: y.st, naest: y.naest, sidast: y.sidast, n: y.n, telja: y.telja });
    }
    const R = { r: 0, y: 1, g: 2 };
    okkar.sort((a, b) => (R[a.st] - R[b.st]) || a.nafn.localeCompare(b.nafn, 'is'));
    onnur.sort((a, b) => a.nafn.localeCompare(b.nafn, 'is'));
    return { okkar, onnur };
  }

  /* ── GÖGN ────────────────────────────────────────────────────────────────────────────────────────────────── */
  let _g = null, _t = 0, _hledur = false, _villa = '';
  async function lesa() {
    const sb = SB(); if (!sb) throw new Error('ekkert samband við grunninn');
    // AÐEINS lestur — skrif í stadur_kerfi fara um window.Flokkun (449a), hér eru engin
    const r = await sb.from('stadur_kerfi').select('fyrirtaeki_id,kerfi,til_stadar,thjonustuadili,athugasemd,uppfaert').eq('kerfi', KERFI).eq('til_stadar', 'ja');
    if (r.error) throw r.error;
    const kerfi = r.data || [];
    const ids = [...new Set(kerfi.map((x) => +x.fyrirtaeki_id).filter(Boolean))];
    const co = {};
    if (ids.length) {
      const c = await sb.from('fyrirtaeki').select('id,nafn,heimilisfang').in('id', ids);
      if (c.error) throw c.error;
      (c.data || []).forEach((x) => { co[x.id] = x; });
    }
    const blob = (AS() && AS().path && AS().path('vatnsudakerfi_vinnuform')) || {};
    return radir(kerfi, blob, co, new Date().getFullYear(), idag());
  }
  async function reload() {
    if (_hledur) return;
    _hledur = true; teikna();
    try { _g = await lesa(); _villa = ''; _t = Date.now(); }
    catch (e) { _villa = (e && e.message) || String(e); console.warn('[540]', e); _t = Date.now() - 45000; }   // reynt aftur eftir 15 s
    _hledur = false; teikna();
  }

  /* ── CSS ────────────────────────────────────────────────────────────────────────────────────────────────── */
  function css() {
    if (document.getElementById(ID + '-css')) return;
    const st = document.createElement('style'); st.id = ID + '-css';
    const R = '.' + ID;   // ein ræma per hýsil → klasi, ekki id
    st.textContent = [
      R + '{max-width:1280px;margin:0 auto;padding:16px 20px 0;box-sizing:border-box;font-family:' + SANS + ';color:#11141c}',
      R + ' .ud-k{border-radius:14px;overflow:hidden;background:#fff;border:1px solid #cfdbe8;box-shadow:0 1px 2px rgba(15,23,42,.05)}',
      R + ' .ud-h{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;color:#fff;background:' + BLATT + '}',
      R + ' .ud-h h3{margin:0;font:700 17px/1.1 ' + SERIF + ';display:flex;align-items:center;gap:8px}',
      R + ' .ud-h h3 small{font:500 10.5px ' + MONO + ';letter-spacing:.12em;text-transform:uppercase;color:#cfe8ff}',
      R + ' .ud-p{font:600 10.5px ' + MONO + ';letter-spacing:.05em;border-radius:99px;padding:3px 9px;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);white-space:nowrap}',
      R + ' .ud-p.r{background:rgba(160,24,24,.5);box-shadow:inset 0 0 0 1px rgba(255,120,120,.6)}' + R + ' .ud-p.y{background:rgba(196,138,31,.45);box-shadow:inset 0 0 0 1px rgba(255,200,110,.6)}' + R + ' .ud-p.g{background:rgba(22,120,63,.45);box-shadow:inset 0 0 0 1px rgba(110,230,150,.5)}',
      R + ' .ud-h .sp{flex:1}',
      R + ' .ud-h button{border:0;border-radius:7px;background:rgba(255,255,255,.14);color:#fff;cursor:pointer;font:600 12px ' + SANS + ';padding:5px 10px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22)}',
      R + ' .ud-r{display:grid;grid-template-columns:minmax(200px,1.3fr) minmax(260px,2fr) auto;gap:10px 16px;align-items:center;padding:9px 14px;border-top:1px solid #e6edf4;cursor:pointer}',
      R + ' .ud-r:hover{background:#f4f8fc}',
      R + ' .ud-r .n b{display:block;font:700 13.5px/1.25 ' + SANS + ';color:#0f172a}',
      R + ' .ud-r .n small{display:block;font:400 11.5px/1.35 ' + SANS + ';color:#5a6679;margin-top:2px}',
      R + ' .ud-r .q{display:flex;gap:6px;flex-wrap:wrap}',
      R + ' .ud-tb{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;min-width:72px;padding:4px 8px;border-radius:9px;border:1px solid #d7dfe8;background:#f6f8fb;font:700 11px ' + MONO + ';color:#3a4250;line-height:1.2}',
      R + ' .ud-tb i{font:500 10px ' + SANS + ';font-style:normal;color:#6b7482;margin-top:1px}',
      R + ' .ud-tb.skodad{background:#dff3e6;border-color:#8fd3a6;color:#0f5e3f}' + R + ' .ud-tb.skodad i{color:#16783f}',
      R + ' .ud-tb.nuna{background:#fbeac6;border-color:#e9c067;color:#7a4e04}' + R + ' .ud-tb.nuna i{color:#8a5c04}',
      R + ' .ud-tb.lidid{background:#fde2e2;border-color:#f0a0a0;color:#8a1c1c}' + R + ' .ud-tb.lidid i{color:#a01818}',
      R + ' .ud-tb.fyrir{opacity:.55}',
      R + ' .ud-r .x{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}',
      R + ' .ud-r .x .st{font:700 10.5px ' + MONO + ';letter-spacing:.06em;text-transform:uppercase;border-radius:99px;padding:3px 9px;color:#fff;background:#8a93a3;white-space:nowrap}',
      R + ' .ud-r .x .st.r{background:#a01818}' + R + ' .ud-r .x .st.y{background:#c48a1f}' + R + ' .ud-r .x .st.g{background:#16783f}',
      R + ' .ud-r .x button{border:1px solid #c9d3df;background:#fff;border-radius:8px;padding:6px 10px;cursor:pointer;font:600 12px ' + SANS + ';color:#11141c;white-space:nowrap}',
      R + ' .ud-r .x button.opna{color:#fff;border:0;background:' + BLATT + '}',
      R + ' .ud-f{padding:8px 14px 10px;border-top:1px solid #e6edf4;font:400 11.5px/1.45 ' + SANS + ';color:#6b7482}',
      R + ' .ud-tomt{padding:14px;font:400 13px ' + SANS + ';color:#5a6679}',
      R + ' .ud-villa{padding:10px 14px;font:500 12.5px ' + SANS + ';color:#8a1c1c;background:#fff4f4;border-top:1px solid #f0c0c0}',
      '@media (max-width:860px){' + R + '{padding:12px 12px 0}' + R + ' .ud-r{grid-template-columns:1fr}' + R + ' .ud-r .x{justify-content:flex-start}' + R + ' .ud-tb{min-width:0;flex:1 1 0}}',
      'html[data-viewmode="mobile"] ' + R + '{padding:12px 12px 0}' + 'html[data-viewmode="mobile"] ' + R + ' .ud-r{grid-template-columns:1fr}' + 'html[data-viewmode="mobile"] ' + R + ' .ud-r .x{justify-content:flex-start}' + 'html[data-viewmode="mobile"] ' + R + ' .ud-tb{min-width:0;flex:1 1 0}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  /* ── TEIKNING ───────────────────────────────────────────────────────────────────────────────────────────── */
  function html() {
    const Y = new Date().getFullYear();
    const g = _g || { okkar: [], onnur: [] };
    const nR = g.okkar.filter((r) => r.st === 'r').length, nY = g.okkar.filter((r) => r.st === 'y').length, nG = g.okkar.filter((r) => r.st === 'g').length;
    let h = '<div class="ud-k"><div class="ud-h"><h3>💦 Vatnsúðakerfi í þjónustu <small>skoðanir ' + Y + '</small></h3>' +
      (g.okkar.length ? '<span class="ud-p">' + g.okkar.length + (g.okkar.length === 1 ? ' kerfi' : ' kerfi') + '</span>' : '') +
      (nR ? '<span class="ud-p r">' + nR + ' liðið óskoðað</span>' : '') + (nY ? '<span class="ud-p y">' + nY + ' á dagskrá núna</span>' : '') + (nG ? '<span class="ud-p g">' + nG + ' í lagi</span>' : '') +
      '<span class="sp"></span><button type="button" data-ud540="endur" title="Endurlesa">' + (_hledur ? '…' : '↻') + '</button></div>';
    if (_villa) h += '<div class="ud-villa">Yfirsýnin hlóðst ekki: ' + esc(_villa) + '</div>';
    if (!_g && _hledur) h += '<div class="ud-tomt">Sæki vatnsúðakerfi…</div>';
    else if (!g.okkar.length) h += '<div class="ud-tomt">Ekkert vatnsúðakerfi er skráð í þjónustu hjá okkur. Kerfi fer í þjónustu á prófíl staðarins (Kerfi og þjónusta → Vatnsúðakerfi → Okkar).</div>';
    h += g.okkar.map((r) => {
      const und = [r.heimilisfang, r.ein ? r.ein + ' einingar' : 'einingar óskráðar', r.tidni + '× á ári', r.fra ? 'frá ' + dmy(r.fra) : '', r.vinnsla ? 'í vinnslu' : ''].filter(Boolean).join(' · ');
      const flisar = r.tbs.map((tb) => '<span class="ud-tb ' + tb.st + '" title="' + esc(tb.heiti + ' (' + tb.man + '): ' + ST_HEITI[tb.st] + (tb.dags ? ' ' + dmy(tb.dags) : '') + (tb.madur ? ' · ' + tb.madur : '') + (tb.doc_id ? ' · skýrsla #' + tb.doc_id : '')) + '">' + esc(tb.stutt.replace(/ \d{4}$/, '')) + '<i>' + esc(tb.st === 'skodad' ? dmy(tb.dags) : ST_HEITI[tb.st].replace(' — óskoðað', '')) + '</i></span>').join('');
      const stT = r.st === 'r' ? 'Komið fram yfir' : r.st === 'y' ? 'Á dagskrá núna' : (r.n ? 'Skoðað ' + r.n + '/' + r.telja : 'Í lagi');
      return '<div class="ud-r" data-fid="' + r.fid + '"><div class="n"><b>' + esc(r.nafn) + '</b><small>' + esc(und) + '</small></div>' +
        '<div class="q">' + flisar + '</div>' +
        '<div class="x"><span class="st ' + r.st + '">' + esc(stT) + '</span><small style="font:500 11px ' + MONO + ';color:#525b6b;white-space:nowrap">næst ' + esc(r.naest.stutt) + '</small>' +
        '<button type="button" class="opna" data-ud540="opna" data-fid="' + r.fid + '">Opna 💦</button>' +
        '<button type="button" data-ud540="dagskra" data-fid="' + r.fid + '" title="Setja ' + esc(r.naest.heiti) + ' á dagskrá (' + esc(TEG_DAGSKRA) + ')">📅 Á dagskrá</button></div></div>';
    }).join('');
    h += '<div class="ud-f">Staðan kemur úr vinnuformi hvers kerfis (💦-flipinn á prófílnum); skoðun með degi verður að skýrslu sem tekjurnar lesa.' +
      (g.onnur.length ? ' Til staðar en ekki hjá okkur: ' + g.onnur.slice(0, 6).map((o) => esc(o.nafn) + ' (' + esc(o.adili || 'þjónustuaðili óvitaður') + ')').join(' · ') + (g.onnur.length > 6 ? ' · +' + (g.onnur.length - 6) : '') + '.' : '') +
      '</div></div>';
    return h;
  }
  const _strips = new Map();   // hýsil-id → ræman hans
  function strimill(hid) {
    let s = _strips.get(hid);
    if (s) return s;
    s = document.createElement('div'); s.id = ID + '-' + hid; s.className = ID; s.setAttribute('data-ud540-host', hid);
    s.addEventListener('click', smellur);
    _strips.set(hid, s);
    return s;
  }
  function teikna() {
    if (!_strips.size) return;
    css();
    const h = html();
    _strips.forEach((s) => { if (s._h !== h) { s._h = h; s.innerHTML = h; } });
  }

  /* ── AÐGERÐIR ───────────────────────────────────────────────────────────────────────────────────────────── */
  async function opna(fid) {
    // 500 fellur á Skjöl-flipann sé staða kerfisins ekki í skyndiminni 539 þegar prófíllinn teiknast — lesum hana fyrst
    const uv = UV(); if (uv && uv.lesa) { try { await uv.lesa(fid); } catch (e) { console.warn('[540] lesa', e); } }
    window.__p2flipi = 'ud';   // 500 velur þennan flipa þegar prófíllinn teiknast
    if (typeof window._openCompanySafe === 'function') { window._openCompanySafe(fid); return; }
    if (window.App && App.switchView) App.switchView('companies');
    setTimeout(() => { if (window.Companies && Companies.openDetail) Companies.openDetail(fid); }, 150);
  }
  function aDagskra(r) {
    if (!(window.Vikudagskra && Vikudagskra.open)) { toast('Dagskrárglugginn (303) er ekki hlaðinn.'); return; }
    const tb = r.naest;
    const d = tb.st === 'framundan' && tb.fra > idag() ? tb.fra : idag();
    // Forfyllt NÝTT verk: hlutur án id → 303 meðhöndlar það sem skráningu (editingId tómt), ekki breytingu
    Vikudagskra.open(d, { date: d, name: r.nafn, type: TEG_DAGSKRA, note: '💦 ' + TEG_DAGSKRA + ' · ' + tb.heiti + (r.ein ? ' · ' + r.ein + ' einingar' : '') + (r.heimilisfang ? ' · ' + r.heimilisfang : '') });
  }
  function smellur(e) {
    const b = e.target.closest('[data-ud540]');
    if (b) {
      e.stopPropagation();
      const fid = +b.dataset.fid;
      if (b.dataset.ud540 === 'endur') { _t = 0; reload(); return; }
      if (b.dataset.ud540 === 'opna') { opna(fid); return; }
      if (b.dataset.ud540 === 'dagskra') { const r = (_g && _g.okkar || []).find((x) => x.fid === fid); if (r) aDagskra(r); return; }
      return;
    }
    const row = e.target.closest('.ud-r[data-fid]');
    if (row) { e.stopPropagation(); opna(+row.dataset.fid); }
  }

  /* ── FESTING Á HÝSLANA ──────────────────────────────────────────────────────────────────────────────────── */
  const _vaktad = new WeakSet();
  function festa() {
    let synilegt = false;
    for (const hid of HOSTS) {
      const h = document.getElementById(hid); if (!h) continue;
      const s = strimill(hid);
      if (h.firstChild !== s) h.insertBefore(s, h.firstChild);
      if (!_vaktad.has(h)) {
        _vaktad.add(h);
        const MO = window.__NativeMutationObserver || MutationObserver;
        new MO(() => { if (h.firstChild !== s && document.body.contains(h)) h.insertBefore(s, h.firstChild); }).observe(h, { childList: true });
      }
      if (h.offsetParent !== null) synilegt = true;
    }
    // Aðeins _t ræður endurlestri (eftir villu er _t sett 45 s aftur → næsta tilraun eftir 15 s, ekki á hverju tikki)
    if (synilegt) { if (Date.now() - _t > 60000) reload(); else teikna(); }
  }
  setInterval(festa, 1000);
  const synileg = () => [..._strips.values()].some((s) => s.offsetParent !== null);
  document.addEventListener('ud539:uppfaert', () => { _t = 0; if (synileg()) reload(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', festa); else festa();

  window.UdaYfirlit = { radir, reload, festa, TEG_DAGSKRA, version: '540' };
  console.log('[patch-540] vatnsúðakerfi: yfirsýn ársfjórðungsskoðana');
})();
/* === END 540 === */
