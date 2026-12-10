/* === TEIKNING: HERBERGI / ÍBÚÐIR MEÐ STÖÐU (557) ===========================
 *
 * Agnar 10.12.2026, Bríetartún 9–11 (45 íbúðir, eitt tæki í hverri): „I kind of need to be able to register to what
 * appartments we were able to get in to inspect or take to workshop for a recharge" … „smella til að skipta milli
 * yfirfarið, Verkstæði, lokað, Eftir, og ef klikkað aftur þá bara aftur í yfirfarið … ef haldið inni þá er hægt að skrifa
 * herbergisnúmerið … tvíklikkað til að losa og færa, og eitt click breytir stöðu … breið/lágan kassa".
 *
 * Merkið er stimpill úr Merki-ræmunni (433, id 'herbergi'):
 *   { unitId: 's:herbergi:…', kind: 'sign', sign: 'herbergi', x, y, nr: '09-01', stada: 'eftir', stadaKl: ISO }
 * Það liggur á hæðinni (teikning_bord.haedir[].markers) og vistast um TeiknMerking.vistaAdThjoni (375 sameinar) —
 * eins á öllum vélum og símum.
 *
 *   · EITT BANK breytir stöðu: Eftir → Yfirfarið → Verkstæði → Lokað → Eftir … Nýr kassi byrjar á Eftir, svo fyrsta
 *     bankið er Yfirfarið (algengast á staðnum).
 *   · HALDIÐ INNI (0,55 s): gluggi — herbergisnúmer, staðan beint, Eyða.
 *   · TVÍBANK (innan 0,3 s): fyrra bankið gengur til baka og kassinn LOSNAR (gylltur brotinn rammi) — dragðu hann; hann
 *     festist aftur þegar honum er sleppt. Annars er kassinn LÆSTUR: bank færir hann aldrei, og dráttur sem byrjar á
 *     honum færir teikninguna (síminn — fingurinn lendir oft á kassa).
 *   · Talning efst til vinstri: staða hæðarinnar og alls hússins.
 * ========================================================================== */
(() => {
  if (window.TeiknHerbergi) return;

  const SIGN = 'herbergi';
  const STODUR = {
    eftir: { nafn: 'Eftir', bg: '#ffffff', fg: '#111827', rammi: '#374151' },
    yfirfarid: { nafn: 'Yfirfarið', bg: '#15803d', fg: '#ffffff', rammi: '#0b4f24' },
    verkstaedi: { nafn: 'Verkstæði', bg: '#1d4ed8', fg: '#ffffff', rammi: '#172f7a' },
    lokad: { nafn: 'Lokað', bg: '#b91c1c', fg: '#ffffff', rammi: '#6b1010' }
  };
  const ROD = ['yfirfarid', 'verkstaedi', 'lokad', 'eftir'];       // röð bankanna; Eftir (eða ekkert) → Yfirfarið
  const naestaStada = k => ROD[(ROD.indexOf(k) + 1) % ROD.length];
  const HALD_MS = 550, TVI_MS = 320, HREYFING = 10;   // tvíbank: frá fyrsta slepp að næstu snertingu (eins og Android)

  const H = { g: null, fingur: new Set(), losad: null, losT: 0, faersla: null, sidast: null, vista: 0, sidastaNr: '', gluggi: null, glugginnT: 0 };
  const FP = () => window.FloorPlan;
  const TM = () => window.TeiknMerking;
  const erHerbergi = m => !!(m && m.kind === 'sign' && m.sign === SIGN);
  const segja = t => { try { if (window.Toast && Toast.show) Toast.show(t); } catch (_) {} };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plan = () => { const F = FP(); return F && F.companyId ? F.plans[F.companyId] : null; };
  const modalOpinn = () => { const m = document.getElementById('modal-floorplan'); return !!(m && m.isConnected && m.classList.contains('open')); };

  /* ── RÚMFRÆÐI: breiður, lágur kassi; allt í hlutfalli við stærð táknsins (s) ── */
  let _mal = null;
  function breiddTexta(t, thyngd) {
    if (!_mal) _mal = document.createElement('canvas').getContext('2d');
    _mal.font = thyngd + ' 100px system-ui,Segoe UI,Arial,sans-serif';
    return _mal.measureText(String(t)).width / 100;      // á hverja einingu leturstærðar
  }
  // Stærð kassanna (Agnar 10.12.2026: „of stórt … væri fínt að geta líka minkað stærð"): sjálfgefið ~25 % minna en fyrst,
  // og kvarði `hk` á hverjum kassa — gluggaval breytir öllum kössum hússins í einu, svo þeir haldast jafnstórir.
  const kvardi = m => { const k = +(m && m.hk); return k > 0 ? Math.min(3, Math.max(0.3, k)) : 1; };
  function maal(m, s) {
    const st = STODUR[m.stada] || STODUR.eftir, nr = String(m.nr || '?');
    const h = Math.max(8, s * 0.38 * kvardi(m)), fNr = h * 0.6, fSt = h * 0.4, pad = h * 0.32, bil = h * 0.28;
    const wNr = breiddTexta(nr, 800) * fNr, wSt = breiddTexta(st.nafn, 600) * fSt;
    return { st, nr, h, fNr, fSt, pad, bil, wNr, wSt, w: pad + wNr + bil + wSt + pad };
  }
  function teiknaKassa(ctx, m, mx, my, s) {
    const g = maal(m, s), x = mx - g.w / 2, y = my - g.h / 2, r = g.h * 0.24;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = Math.max(2, g.h * 0.16); ctx.shadowOffsetY = Math.max(1, g.h * 0.06);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, g.w, g.h, r); else ctx.rect(x, y, g.w, g.h);
    ctx.fillStyle = g.st.bg; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = Math.max(1.2, g.h * 0.07); ctx.strokeStyle = g.st.rammi; ctx.stroke();
    if (H.losad && H.losad === m.unitId) {                 // losaður: gylltur brotinn rammi utan um
      ctx.setLineDash([g.h * 0.22, g.h * 0.14]); ctx.lineWidth = Math.max(2, g.h * 0.12); ctx.strokeStyle = '#d9a53a';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - g.h * 0.18, y - g.h * 0.18, g.w + g.h * 0.36, g.h * 1.36, r * 1.4); else ctx.rect(x - g.h * 0.18, y - g.h * 0.18, g.w + g.h * 0.36, g.h * 1.36);
      ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = g.st.fg;
    ctx.font = '800 ' + g.fNr.toFixed(1) + 'px system-ui,Segoe UI,Arial,sans-serif';
    ctx.fillText(g.nr, x + g.pad, my + g.h * 0.03);
    ctx.globalAlpha = 0.92;
    ctx.font = '600 ' + g.fSt.toFixed(1) + 'px system-ui,Segoe UI,Arial,sans-serif';
    ctx.fillText(g.st.nafn, x + g.pad + g.wNr + g.bil, my + g.h * 0.05);
    ctx.restore();
  }

  /* ── HITTA KASSA undir fingri (sömu hnit og 433 finnaMerki, en rétthyrningur í stað hrings) ── */
  function finnaHerbergi(e) {
    const c = document.getElementById('fp-canvas'), p = plan(), T = TM();
    if (!c || !c.width || !p || !T || !T.skjaStaerd) return null;
    const r = c.getBoundingClientRect();
    if (r.width < 2) return null;
    let best = null, bd = 1e9;
    (p.markers || []).forEach(m => {
      if (!erHerbergi(m)) return;
      if (window.TeiknSia && TeiknSia.falid(m, FP() && FP().units)) return;
      const sx = r.left + m.x * (r.width / c.width), sy = r.top + m.y * (r.height / c.height);
      const g = maal(m, T.skjaStaerd(m, r.width)), slak = 6;
      const dx = Math.abs(e.clientX - sx), dy = Math.abs(e.clientY - sy);
      if (dx <= g.w / 2 + slak && dy <= g.h / 2 + slak) { const d = Math.hypot(dx, dy); if (d <= bd) { bd = d; best = m; } }
    });
    return best;
  }

  /* ── ALLIR KASSAR HÚSSINS (virka hæðin úr plan.markers, hinar úr haedir[]) ── */
  function allirKassar() {
    const p = plan(); if (!p) return [];
    const v = window.TeiknBord && typeof TeiknBord.virk === 'function' ? TeiknBord.virk() : 0;
    const hs = Array.isArray(p.haedir) && p.haedir.length ? p.haedir : null;
    return (hs ? hs.reduce((a, h, i) => a.concat(i === v ? (p.markers || []) : (h && h.markers) || []), []) : (p.markers || [])).filter(erHerbergi);
  }
  function husKvardi() { const m = allirKassar().find(x => +x.hk > 0); return m ? kvardi(m) : 1; }
  function setjaKvarda(k) {
    k = Math.round(Math.min(3, Math.max(0.3, k)) * 100) / 100;
    allirKassar().forEach(m => { if (k === 1) delete m.hk; else m.hk = k; });
    try { if (window.TeiknBord && TeiknBord.samstilla) TeiknBord.samstilla(); } catch (_) {}
    endurteikna(); vistaSeinna();
    return k;
  }

  /* ── STAÐA, VISTUN, ENDURTEIKNUN ── */
  function endurteikna() {
    const F = FP();
    try { if (F && F._renderCanvas) F._renderCanvas(); } catch (_) {}
    try { const y = document.getElementById('fp-yfirlag'); if (y) y._t433 = ''; } catch (_) {}
    try { const T = TM(); if (T && T.velja && T.valid && T.valid()) T.velja(T.valid()); } catch (_) {}   // ræman undir teikningunni sýni nýju stöðuna
    talning();
  }
  function vistaStrax() {
    clearTimeout(H.vista); H.vista = 0;
    try { if (window.TeiknBord && TeiknBord.samstilla) TeiknBord.samstilla(); } catch (_) {}
    try { const T = TM(); if (T && T.vistaAdThjoni) T.vistaAdThjoni(); } catch (e) { console.warn('[557] vista', e); }
  }
  function vistaSeinna() { clearTimeout(H.vista); H.vista = setTimeout(vistaStrax, 450); }   // hröð bönk → ein vistun
  function setjaStodu(m, k) {
    if (!m || !STODUR[k]) return;
    m.stada = k; m.stadaKl = new Date().toISOString();
    try { if (window.TeiknBord && TeiknBord.samstilla) TeiknBord.samstilla(); } catch (_) {}
    endurteikna(); vistaSeinna();
  }
  function titra() { try { if (navigator.vibrate) navigator.vibrate(12); } catch (_) {} }

  function bank(m, tvi) {
    const nu = Date.now(), s = H.sidast;
    if (tvi && s && s.unitId === m.unitId) {                     // tvíbank: fyrra bankið til baka og kassinn losnar
      H.sidast = null;
      setjaStodu(m, s.fra);
      H.losad = m.unitId; H.losT = nu;
      titra(); endurteikna();
      segja('Herbergi ' + (m.nr || '') + ' losað — dragðu það á réttan stað');
      return;
    }
    const fra = STODUR[m.stada] ? m.stada : 'eftir';
    H.sidast = { unitId: m.unitId, t: nu, fra };
    setjaStodu(m, naestaStada(fra));
    titra();
  }

  /* ── BENDINGAR: bank / hald / tvíbank á læstum kassa; losaður kassi fer í drátt 433 ── */
  function hreinsaG() { if (H.g) { clearTimeout(H.g.lp); H.g = null; } }
  function hefja(e, m) {
    hreinsaG();
    const s = H.sidast;
    const g = { m, id: e.pointerId, x0: e.clientX, y0: e.clientY, hald: false, tvi: !!(s && s.unitId === m.unitId && Date.now() - s.t < TVI_MS) };
    g.lp = setTimeout(() => { if (H.g !== g) return; g.hald = true; titra(); opnaGlugga(m, false); }, HALD_MS);
    H.g = g;
  }
  function vefjaGrip() {
    const T = TM();
    if (!T || typeof T.grip !== 'function') return false;
    if (T.__h557) return true;
    const upp = T.grip;
    T.grip = function (e) {
      try {
        const F = FP();
        if (e && (e.button == null || e.button === 0) && F && F.bgImage && !document.getElementById('fp-3d') &&
            !(window.TeiknBord && TeiknBord.hamur && TeiknBord.hamur()) && H.fingur.size <= 1 && !H.gluggi) {
          const m = finnaHerbergi(e);
          if (m) {
            if (H.losad === m.unitId) { H.faersla = m.unitId; return upp.call(this, e); }   // losaður: venjulegur dráttur 433
            hefja(e, m);
            return false;   // læstur: 383 fær fingurinn (færa / klípa teikninguna); bank eða hald ræðst við slepp
          }
        }
      } catch (err) { console.warn('[557] grip', err); }
      return upp.call(this, e);
    };
    T.__h557 = true;
    return true;
  }
  document.addEventListener('pointerdown', e => {
    H.fingur.add(e.pointerId);
    if (H.g && e.pointerId !== H.g.id) hreinsaG();               // annar fingur = klípa, ekki bank
    if (H.losad && Date.now() - H.losT > 12000) { H.losad = null; endurteikna(); }   // gleymdur losaður kassi læsist
  }, true);
  document.addEventListener('pointermove', e => {
    const g = H.g;
    if (g && e.pointerId === g.id && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > HREYFING) hreinsaG();
  }, true);
  document.addEventListener('pointerup', e => {
    H.fingur.delete(e.pointerId);
    const g = H.g;
    if (g && e.pointerId === g.id) { clearTimeout(g.lp); H.g = null; if (!g.hald) bank(g.m, g.tvi); }
    if (H.faersla) { H.faersla = null; H.losad = null; setTimeout(endurteikna, 0); }   // fluttur → læstur aftur (433 vistar staðinn)
  }, true);
  document.addEventListener('pointercancel', e => { H.fingur.delete(e.pointerId); hreinsaG(); }, true);
  // Löng ýting á síma kveikir líka „contextmenu" — þá opnaði 433 sína valmynd ofan á gluggann. Kassinn á haldið sjálfur.
  window.addEventListener('contextmenu', e => {
    if (!modalOpinn()) return;
    if (H.g || (H.gluggi && Date.now() - H.glugginnT < 2000)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  window.addEventListener('pagehide', () => { if (H.vista) vistaStrax(); });

  /* ── NÝR KASSI úr Merki-ræmunni (433 sendir teikn-herbergi-nytt) ── */
  function naestaNr(s) {
    s = String(s || '');
    return /\d/.test(s) ? s.replace(/(\d+)(?!.*\d)/, d => String(+d + 1).padStart(d.length, '0')) : '';
  }
  document.addEventListener('teikn-herbergi-nytt', e => {
    const m = e && e.detail;
    if (!erHerbergi(m)) return;
    if (!m.stada) m.stada = 'eftir';
    const k = husKvardi(); if (k !== 1) m.hk = k;
    setTimeout(() => opnaGlugga(m, true), 30);
  });

  /* ── GLUGGINN (hald eða nýr kassi): númer, staða, Eyða ── */
  function lokaGlugga() { if (H.gluggi) { try { H.gluggi.remove(); } catch (_) {} H.gluggi = null; } }
  function opnaGlugga(m, ny) {
    lokaGlugga();
    stilar();
    const el = document.createElement('div');
    el.id = 'hb557'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Herbergi');
    const tillaga = ny && !m.nr ? naestaNr(H.sidastaNr) : (m.nr || '');
    el.innerHTML = '<div class="hb-k">' +
      '<label for="hb557-nr">' + (ny ? 'Nýtt herbergi — númer' : 'Herbergi / íbúð') + '</label>' +
      '<input id="hb557-nr" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" value="' + esc(tillaga) + '" placeholder="t.d. 09-01">' +
      '<div class="hb-st" role="group" aria-label="Staða">' + ['eftir', 'yfirfarid', 'verkstaedi', 'lokad'].map(k =>
        '<button type="button" data-st="' + k + '" aria-pressed="' + ((m.stada || 'eftir') === k) + '" style="--b:' + STODUR[k].bg + ';--f:' + STODUR[k].fg + ';--r:' + STODUR[k].rammi + '">' + STODUR[k].nafn + '</button>').join('') + '</div>' +
      '<div class="hb-sz"><span>Stærð allra kassa</span><button type="button" data-a="minni" aria-label="Minnka alla kassa">−</button><b>' + Math.round(husKvardi() * 100) + ' %</b><button type="button" data-a="staerri" aria-label="Stækka alla kassa">+</button></div>' +
      '<div class="hb-ad">' +
        (ny ? '<button type="button" data-a="haetta" class="hb-x">Hætta við</button>' : '<button type="button" data-a="eyda" class="hb-x">Eyða kassa</button><button type="button" data-a="loka">Loka</button>') +
        '<i></i>' +
        (ny ? '<button type="button" data-a="vista" class="hb-v2">Vista</button><button type="button" data-a="naesta" class="hb-v">Vista + næsta</button>' : '<button type="button" data-a="vista" class="hb-v">Vista</button>') +
      '</div></div>';
    document.body.appendChild(el);
    H.gluggi = el; H.glugginnT = Date.now();
    let stada = m.stada || 'eftir';
    const inn = el.querySelector('#hb557-nr');
    const ljuka = (halda) => {
      const nr = String(inn.value || '').trim();
      m.nr = nr || m.nr || '';
      if (nr) H.sidastaNr = nr;
      if (stada !== m.stada) { m.stada = stada; m.stadaKl = new Date().toISOString(); }
      lokaGlugga();
      try { if (window.TeiknBord && TeiknBord.samstilla) TeiknBord.samstilla(); } catch (_) {}
      endurteikna(); vistaStrax();
      if (halda) {
        try { const T = TM(); if (T && T.vopna) T.vopna(SIGN); } catch (_) {}
        const info = document.getElementById('fp-info');
        if (info) info.textContent = 'Smelltu á næsta herbergi á teikningunni (' + (naestaNr(H.sidastaNr) || 'næsta númer') + ').';
      }
    };
    el.addEventListener('pointerdown', ev => ev.stopPropagation());
    el.addEventListener('click', ev => {
      const st = ev.target.closest('[data-st]');
      if (st) { stada = st.getAttribute('data-st'); el.querySelectorAll('[data-st]').forEach(b => b.setAttribute('aria-pressed', String(b === st))); return; }
      const b = ev.target.closest('[data-a]'); if (!b) return;
      const a = b.getAttribute('data-a');
      if (a === 'minni' || a === 'staerri') {
        const k = setjaKvarda(husKvardi() * (a === 'minni' ? 0.85 : 1 / 0.85));
        const t = el.querySelector('.hb-sz b'); if (t) t.textContent = Math.round(k * 100) + ' %';
        return;
      }
      if (a === 'vista') ljuka(false);
      else if (a === 'naesta') ljuka(true);
      else if (a === 'loka') lokaGlugga();
      else if (a === 'haetta' || a === 'eyda') {
        lokaGlugga();
        try { const T = TM(); if (T && T.eydaMerki) T.eydaMerki(m); } catch (e) { console.warn('[557] eyda', e); }
        talning();
      }
    });
    inn.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') { ev.preventDefault(); ljuka(ny); }
      else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); if (ny) { lokaGlugga(); try { TM().eydaMerki(m); } catch (_) {} } else lokaGlugga(); }
    });
    setTimeout(() => { try { inn.focus(); inn.select(); } catch (_) {} }, 40);
  }

  /* ── TALNING efst til vinstri á teikningunni: hæðin og allt húsið ── */
  function telja(L) {
    const t = { alls: 0, eftir: 0, yfirfarid: 0, verkstaedi: 0, lokad: 0 };
    L.forEach(m => { if (erHerbergi(m)) { t.alls++; t[STODUR[m.stada] ? m.stada : 'eftir']++; } });
    return t;
  }
  function talning() {
    const main = document.getElementById('fp-main');
    if (!main) return;
    const p = plan();
    const v = window.TeiknBord && typeof TeiknBord.virk === 'function' ? TeiknBord.virk() : 0;
    const hs = p && Array.isArray(p.haedir) && p.haedir.length ? p.haedir : null;
    const haed = telja((p && p.markers) || []);
    const hus = hs ? telja(hs.reduce((a, h, i) => a.concat(i === v ? (p.markers || []) : (h && h.markers) || []), [])) : haed;
    let el = document.getElementById('hb557-tal');
    if (!hus.alls) { if (el) el.hidden = true; return; }
    if (!el) { stilar(); el = document.createElement('div'); el.id = 'hb557-tal'; main.appendChild(el); }
    // neðst til vinstri, ofan við smámyndaræmuna (555) — efst hylja hæðaflipar símans hana
    const th = main.querySelector(':scope > #fp-thumbs'), nedst = (th && th.offsetHeight ? th.offsetHeight + 16 : 8) + 'px';
    if (el.style.bottom !== nedst) el.style.bottom = nedst;
    const bit = (k, n) => '<span><i style="background:' + STODUR[k].bg + ';border-color:' + STODUR[k].rammi + '"></i>' + n + ' ' + STODUR[k].nafn.toLowerCase() + '</span>';
    const html = (haed.alls ? '<b>Hæðin</b>' + ['yfirfarid', 'verkstaedi', 'lokad', 'eftir'].map(k => bit(k, haed[k])).join('') : '<b>Hæðin</b><span>engin herbergi</span>') +
      (hs ? '<b class="hb-hus">Húsið ' + hus.yfirfarid + '/' + hus.alls + ' yfirfarin</b>' + (hus.verkstaedi ? '<span>' + hus.verkstaedi + ' á verkst.</span>' : '') + (hus.lokad ? '<span>' + hus.lokad + ' lokuð</span>' : '') : '');
    if (el.innerHTML !== html) el.innerHTML = html;
    if (el.hidden) el.hidden = false;
  }

  function stilar() {
    if (document.getElementById('hb557-css')) return;
    const st = document.createElement('style'); st.id = 'hb557-css';
    st.textContent =
      '#fp-main{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}' +
      '#hb557-tal{position:absolute;left:8px;bottom:8px;z-index:6;pointer-events:none;display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;max-width:calc(100% - 16px);padding:6px 10px;border-radius:10px;background:rgba(20,18,15,.86);color:#f1ede4;font:600 12px/1.3 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3)}' +
      '#hb557-tal[hidden]{display:none!important}' +
      '#hb557-tal b{font-weight:800;color:#d9b45a}#hb557-tal b.hb-hus{margin-left:4px}' +
      '#hb557-tal span{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}' +
      '#hb557-tal i{display:inline-block;width:10px;height:10px;border-radius:3px;border:1px solid}' +
      '#hb557{position:fixed;inset:0;z-index:100060;display:flex;align-items:flex-start;justify-content:center;padding:max(14px,env(safe-area-inset-top)) 12px 12px;background:rgba(10,9,8,.45)}' +
      '#hb557 .hb-k{width:min(440px,100%);margin-top:6vh;padding:16px;border-radius:16px;background:#1c1916;color:#f1ede4;border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 48px rgba(0,0,0,.55);font:600 14px system-ui,sans-serif}' +
      '#hb557 label{display:block;margin:0 0 8px;font:700 12px system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:rgba(241,237,228,.7)}' +
      '#hb557 input{box-sizing:border-box;width:100%;height:52px;padding:0 14px;border-radius:12px;border:2px solid #d9b45a;background:#fff;color:#111;font:800 24px system-ui,sans-serif;letter-spacing:.03em}' +
      '#hb557 .hb-st{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:12px 0}' +
      '#hb557 .hb-st button{min-height:48px;padding:0 4px;border-radius:10px;border:2px solid var(--r);background:var(--b);color:var(--f);font:700 13px system-ui,sans-serif;cursor:pointer;opacity:.72}' +
      '#hb557 .hb-st button[aria-pressed="true"]{opacity:1;box-shadow:0 0 0 3px #d9b45a}' +
      '#hb557 .hb-sz{display:flex;align-items:center;gap:8px;margin:0 0 12px}#hb557 .hb-sz span{flex:1;font:700 12px system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:rgba(241,237,228,.7)}' +
      '#hb557 .hb-sz button{width:48px;height:44px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:#f1ede4;font:800 22px system-ui,sans-serif;cursor:pointer}' +
      '#hb557 .hb-sz b{min-width:58px;text-align:center;font:800 15px system-ui,sans-serif}' +
      '#hb557 .hb-ad{display:flex;flex-wrap:wrap;gap:8px;align-items:center}#hb557 .hb-ad i{flex:1}' +
      '#hb557 .hb-ad button{min-height:48px;padding:0 14px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#f1ede4;font:700 14px system-ui,sans-serif;cursor:pointer}' +
      '#hb557 .hb-ad .hb-x{color:#fecaca;border-color:rgba(254,202,202,.35)}' +
      '#hb557 .hb-ad .hb-v{background:#d9b45a;border-color:#d9b45a;color:#1c1916}' +
      '#hb557 .hb-ad .hb-v2{border-color:#d9b45a;color:#f1ede4}';
    document.head.appendChild(st);
  }

  /* ── TÁKNIN: kassinn í stað almenna merkisins (2D, forskoðun prófíls, vinnumynd, prentun) og í Merki-ræmunni ── */
  function vefjaTakn() {
    const T = window.TeiknTakn;
    if (!T || typeof T.teiknaMerki !== 'function') return false;
    if (T.__h557) return true;
    const merki = T.teiknaMerki, span = T.teiknaISpan;
    T.teiknaMerki = function (ctx, m, mx, my, s, units) {
      if (erHerbergi(m)) { try { teiknaKassa(ctx, m, mx, my, s); return; } catch (e) { console.warn('[557] teikna', e); } }
      return merki.apply(this, arguments);
    };
    if (typeof span === 'function') T.teiknaISpan = function (el, def) {
      if (el && def && def.id === SIGN) {
        const c = document.createElement('canvas'); c.width = 44; c.height = 44; c.style.cssText = 'width:22px;height:22px;display:block';
        const x = c.getContext('2d');
        x.fillStyle = '#15803d'; x.strokeStyle = '#0b4f24'; x.lineWidth = 2; x.beginPath();
        if (x.roundRect) x.roundRect(2, 12, 40, 20, 5); else x.rect(2, 12, 40, 20); x.fill(); x.stroke();
        x.fillStyle = '#fff'; x.font = '800 13px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('101', 22, 22.5);
        el.innerHTML = ''; el.style.background = 'transparent'; el.appendChild(c);
        return;
      }
      return span.apply(this, arguments);
    };
    T.__h557 = true;
    return true;
  }

  // Lykill sem 383 setur í fingrafar yfirlagsins: staða/númer kassanna og hvaða kassi er losaður — breyting teiknar upp á nýtt.
  function lykill() {
    const p = plan(); let s = H.losad || '';
    ((p && p.markers) || []).forEach(m => { if (erHerbergi(m)) s += '|' + (m.nr || '') + (m.stada || '') + (m.hk || ''); });
    return s;
  }

  window.TeiknHerbergi = { lykill, finnaHerbergi, teiknaKassa, opnaGlugga, talning, stodur: STODUR, naestaNr };

  function tikk() {
    vefjaTakn(); vefjaGrip();
    if (modalOpinn()) talning();
    else { lokaGlugga(); H.losad = null; }
  }
  tikk();
  setInterval(() => { try { tikk(); } catch (_) {} }, 700);
})();
