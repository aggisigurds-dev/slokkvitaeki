/* === 549 — KERFISÞJÓNUSTA: ÚÐAKERFI OG STIGLEIÐSLA SEM SÍÐUR (Binni Firestarter) — 04.12.2026 ========================
 *
 * Agnar 04.12.2026: appið Binni Firestarter á að hafa „úðakerfisþjónusta, Stigaleiðsluþjónusta". Bæði kerfin búa sem flipar á
 * prófíl fyrirtækis (539 / 543) og úðakerfið sem ræma á brunakerfissíðunni (540) — en hvorugt átti síðu sem app getur sýnt.
 * Þessi patch gefur hvoru kerfi eina þétta síðu: kerfin í þjónustu hjá okkur, staða ársins, síðasta og næsta skoðun, og tveir
 * takkar: „Opna" (prófíllinn á flipa kerfisins — þar er skoðunin og úttektarreikningurinn) og „🧾 Reikningur" (548 Gera reikning,
 * forstillt á fyrirtækið og kerfið — fyrir útkall eða sölu).
 *
 * GÖGN (aðeins lesið): v_thjonusta_stada (GAGNALÍKAN R1–R8 — ein staða per fyrirtæki × kerfi) + fyrirtaeki (heimilisfang).
 * Engin rökfærsla um stöðu er afrituð hér: stada_ars / sidasta_skodun / naesta_skodun / reikningur_ar koma beint úr sýninni.
 * Ekkert er skrifað.
 *
 * Síðulyklar: 'kerfi-vatnsudakerfi' og 'kerfi-stigleidsla' (App.switchView + #hash). Þær eru í PAGES í 261.
 * API: window.KerfiThjonustulisti = { opna(kerfi), endurhlada(), version }
 * ================================================================================================================ */
(() => {
  if (window.KerfiThjonustulisti) return;

  const SANS = '"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const DISP = '"Playfair Display",Georgia,serif';
  const METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
  const KERFI = {
    vatnsudakerfi: { heiti: 'Úðakerfisþjónusta', stutt: 'Úðakerfi', takn: '💦', flipi: 'ud', lysing: 'Vatnsúðakerfi (sprinkler) í þjónustu hjá okkur' },
    stigleidsla:   { heiti: 'Stigleiðsluþjónusta', stutt: 'Stigleiðsla', /* 🪜 er kassi á Windows 10 — teikning (sami stigi og 261 B48_PG.ladder) */ takn: '<svg viewBox="0 0 24 24" width="1.1em" height="1.1em" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-.15em"><path d="M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8"/></svg>', flipi: 'st', lysing: 'Stigleiðslur í þjónustu hjá okkur' }
  };
  const lykill = (k) => 'kerfi-' + k;
  const kerfiUrLykli = (v) => { const m = /^kerfi-(.+)$/.exec(String(v || '')); return m && KERFI[m[1]] ? m[1] : null; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SB = () => (window.DB && window.DB.sb) || null;
  const toast = (m) => { try { if (window.Toast && Toast.show) return Toast.show(m); } catch (_) {} console.log('[549] ' + m); };
  const MAN = ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des'];
  const dags = (d) => { if (!d) return '—'; const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d)); return m ? (+m[3]) + '. ' + MAN[+m[2] - 1] + ' ' + m[1] : String(d); };
  const ktSnid = (kt) => { const d = String(kt || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 6) + '-' + d.slice(6) : (kt || ''); };

  const S = { gogn: {}, villa: {}, hladur: {} };

  async function saekja(k) {
    const sb = SB(); if (!sb) { S.villa[k] = 'Ekkert samband við grunninn'; return; }
    S.hladur[k] = true; S.villa[k] = null; teikna(k);
    try {
      const r = await sb.from('v_thjonusta_stada').select('fyrirtaeki_id,nafn,kennitala,i_thjonustu,tidni_man,manudur,sidasta_skodun,naesta_skodun,stada_ars,skyrsla_ar,reikningur_ar,osamraemi').eq('kerfi', k).limit(500);
      if (r.error) throw r.error;
      // 04.12.2026: prófunarfélögin (1404 Test fyrirtæki, 1988 PRÓFUN B) sjást ekki í öppunum — sama regla og 385.
      const iApp = !!(document.body && document.body.classList.contains('appmode'));
      const radir = (r.data || []).filter((x) => !iApp || [1404, 1988].indexOf(+x.fyrirtaeki_id) < 0);
      const ids = Array.from(new Set(radir.map((x) => x.fyrirtaeki_id).filter(Boolean)));
      const heim = {};
      if (ids.length) {
        const f = await sb.from('fyrirtaeki').select('id,heimilisfang').in('id', ids);
        ((f && f.data) || []).forEach((x) => { heim[x.id] = x.heimilisfang || ''; });
      }
      radir.forEach((x) => { x.heimilisfang = heim[x.fyrirtaeki_id] || ''; });
      const rod = (x) => (x.stada_ars === 'skodad' ? 1 : 0);
      radir.sort((a, b) => rod(a) - rod(b) || String(a.naesta_skodun || '9999').localeCompare(String(b.naesta_skodun || '9999')) || String(a.nafn || '').localeCompare(String(b.nafn || ''), 'is'));
      S.gogn[k] = { t: Date.now(), radir };
    } catch (e) { S.villa[k] = (e && e.message) || String(e); }
    S.hladur[k] = false; teikna(k);
  }

  function radHtml(x, k) {
    const skodad = x.stada_ars === 'skodad';
    const ar = new Date().getFullYear();
    const reikn = x.reikningur_ar === ar;
    const ath = (x.osamraemi || []).indexOf('manudur_vantar') >= 0 ? 'Skoðunarmánuð vantar' : '';
    return '<div class="kt-r' + (skodad ? ' ok' : '') + '">' +
      '<div class="kt-t"><b>' + esc(x.nafn || ('Fyrirtæki ' + x.fyrirtaeki_id)) + '</b>' +
        '<span class="kt-m">' + esc([x.heimilisfang, ktSnid(x.kennitala)].filter(Boolean).join(' · ')) + '</span>' +
        '<span class="kt-st"><i class="kt-pill ' + (skodad ? 'g' : 'a') + '">' + (skodad ? 'Skoðað ' + ar : 'Eftir ' + ar) + '</i>' +
          '<i class="kt-pill ' + (reikn ? 'g' : 'n') + '">' + (reikn ? 'Reikningur ' + ar + ' ✓' : 'Enginn reikningur ' + ar) + '</i></span>' +
        '<span class="kt-d">Síðast: ' + dags(x.sidasta_skodun) + ' · Næst: ' + dags(x.naesta_skodun) + (ath ? ' · <em>' + esc(ath) + '</em>' : '') + '</span>' +
      '</div>' +
      '<div class="kt-b"><button type="button" class="kt-btn" data-kt-opna="' + x.fyrirtaeki_id + '">Opna ' + KERFI[k].takn + '</button>' +
        '<button type="button" class="kt-btn kt-btn-r" data-kt-reikn="' + x.fyrirtaeki_id + '">🧾 Reikningur</button></div></div>';
  }

  function teikna(k) {
    const root = document.getElementById('_kt549-' + k); if (!root) return;
    const K = KERFI[k], g = S.gogn[k];
    let meg;
    if (S.villa[k]) meg = '<div class="kt-villa">Listinn hlóðst ekki: ' + esc(S.villa[k]) + ' <button type="button" class="kt-btn" data-kt="endur">Reyna aftur</button></div>';
    else if (!g) meg = '<div class="kt-mut">Sæki kerfin…</div>';
    else {
      const i = g.radir.filter((x) => x.i_thjonustu), u = g.radir.filter((x) => !x.i_thjonustu);
      const eftir = i.filter((x) => x.stada_ars !== 'skodad').length;
      meg = '<div class="kt-sam"><span><b>' + i.length + '</b> í þjónustu</span><span><b>' + eftir + '</b> eftir í ár</span><span><b>' + (i.length - eftir) + '</b> skoðuð</span></div>' +
        (i.length ? i.map((x) => radHtml(x, k)).join('') : '<div class="kt-mut">Ekkert ' + esc(K.stutt.toLowerCase()) + ' er skráð í þjónustu hjá okkur.</div>') +
        (u.length ? '<div class="kt-fot"><div class="kt-lab">Til staðar en ekki í þjónustu hjá okkur (' + u.length + ')</div>' + u.map((x) => radHtml(x, k)).join('') + '</div>' : '');
    }
    root.innerHTML =
      '<header class="kt-haus"><div class="kt-eb">' + K.takn + ' Kerfisþjónusta</div><h1>' + esc(K.heiti) + '</h1><p>' + esc(K.lysing) + '. „Opna" fer á flipa kerfisins á prófílnum (skoðun + úttektarreikningur); „🧾 Reikningur" fyrir útkall eða sölu.</p>' +
      '<button type="button" class="kt-btn kt-endur" data-kt="endur"' + (S.hladur[k] ? ' disabled' : '') + '>' + (S.hladur[k] ? 'Sæki…' : '↻ Endurhlaða') + '</button></header>' + meg;
  }

  async function opnaProfil(fid, k) {
    fid = +fid; if (!fid) return;
    try {
      if (k === 'vatnsudakerfi' && window.UdaVinnuform && UdaVinnuform.lesa) await UdaVinnuform.lesa(fid);
      if (k === 'stigleidsla' && window.StiglVinnuform && StiglVinnuform.lesa) await StiglVinnuform.lesa(fid);
    } catch (_) {}
    window.__p2flipi = KERFI[k].flipi;   // 500 velur flipann þegar prófíllinn teiknast (sama leið og 540)
    if (typeof window._openCompanySafe === 'function') { window._openCompanySafe(fid); return; }
    if (window.App && App.switchView) App.switchView('companies');
    setTimeout(() => { if (window.Companies && Companies.openDetail) Companies.openDetail(fid); }, 150);
  }

  function css() {
    if (document.getElementById('_kt549-css')) return;
    const R = '.kt549';
    const st = document.createElement('style'); st.id = '_kt549-css';
    st.textContent = [
      R + '{font-family:' + SANS + ';color:#11141c;max-width:980px;margin:0 auto;padding:14px 12px 110px;container-type:inline-size}',
      R + ' *{box-sizing:border-box}',
      R + ' .kt-haus{position:relative;background:' + METAL + ';color:#fff;border-radius:14px;padding:16px 18px 14px;margin-bottom:12px;box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 3px 10px rgba(10,14,22,.18)}',
      R + ' .kt-eb{font:700 11px ' + MONO + ';letter-spacing:.2em;text-transform:uppercase;color:#f0a35a}',
      R + ' .kt-haus h1{font:700 26px/1.15 ' + DISP + ';margin:6px 0;color:#fff}',
      R + ' .kt-haus p{margin:0;font-size:14px;line-height:1.45;color:#d9dee6}',
      // Dökk hálfgegnsæ plata (ekki hvít .1): 313 les rgba(255,255,255,.1) sem hvítan grunn og skrifar dökkt blek á málminn.
      R + ' .kt-btn.kt-endur{margin-top:12px;background:rgba(6,10,18,.35);color:#fff;border-color:rgba(255,255,255,.45)}',
      // Sími (~412 px): takkinn undir textanum — ofan á titlinum skar hann „Stigleiðsluþjónusta". Breitt: efst til hægri.
      '@container (min-width:640px){' + R + ' .kt-haus h1{padding-right:150px}' + R + ' .kt-btn.kt-endur{position:absolute;top:14px;right:14px;margin:0}}',
      R + ' .kt-sam{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}',
      R + ' .kt-sam span{background:#fff;border-radius:10px;padding:8px 12px;box-shadow:inset 0 0 0 1px rgba(20,24,34,.14);font-size:14px;color:#3d4452}',
      R + ' .kt-sam b{font:700 18px ' + MONO + ';color:#11141c;margin-right:4px}',
      R + ' .kt-r{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;background:#fff;border-radius:12px;padding:10px 12px;margin-bottom:8px;box-shadow:inset 0 0 0 1px rgba(20,24,34,.14);border-left:4px solid #c2410c}',
      R + ' .kt-r.ok{border-left-color:#16783f}',
      R + ' .kt-t{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1 1 260px}',
      R + ' .kt-t b{font:700 17px/1.25 ' + DISP + '}',
      R + ' .kt-m{font:400 13px ' + MONO + ';color:#4a5160}',
      R + ' .kt-d{font-size:13.5px;color:#3d4452}',
      R + ' .kt-d em{font-style:normal;color:#9a3412;font-weight:600}',
      R + ' .kt-st{display:flex;flex-wrap:wrap;gap:6px}',
      R + ' .kt-pill{font:600 12px ' + SANS + ';font-style:normal;padding:3px 9px;border-radius:999px}',
      R + ' .kt-pill.g{background:#e3f3e9;color:#0b4a26}',
      R + ' .kt-pill.a{background:#fdeee2;color:#8a2f0a}',
      R + ' .kt-pill.n{background:#eef1f5;color:#3d4452}',
      R + ' .kt-b{display:flex;gap:10px;flex-wrap:wrap}',
      R + ' .kt-btn{min-height:44px;padding:8px 14px;border:1px solid #aab2c0;border-radius:10px;background:#fff;color:#11141c;font:600 14px ' + SANS + ';cursor:pointer;white-space:nowrap}',
      R + ' .kt-btn:hover{border-color:#11141c}',
      R + ' .kt-btn.kt-endur:hover{border-color:#fff}',
      R + ' .kt-btn[disabled]{opacity:.55;cursor:default}',
      R + ' .kt-btn-r{background:linear-gradient(145deg,#010d05 0%,#0e5a2e 45%,#16783f 55%,#010f06 100%);color:#fff;border-color:#02160a}',
      R + ' .kt-fot{margin-top:16px}',
      // Joker 04.12: þessir stóðu beint á gráa síðugrunninum (~#9ba1ad) → 2,8–3,8:1. Hvít plata undir, ekki nýr litur.
      R + ' .kt-lab{display:inline-block;background:#fff;border-radius:6px;padding:4px 8px;font:700 12px ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#3d4452;margin:0 0 8px}',
      R + ' .kt-mut{color:#4a5160;font-size:14px;background:#fff;border-radius:10px;padding:10px 12px;box-shadow:inset 0 0 0 1px rgba(20,24,34,.14)}',
      R + ' .kt-villa{color:#9a3412;font-weight:600;display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:#fff;border-radius:10px;padding:10px 12px;box-shadow:inset 0 0 0 1px rgba(20,24,34,.14);border-left:4px solid #9a3412}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function ensureView(k) {
    const id = 'view-' + lykill(k);
    let v = document.getElementById(id);
    if (v) return v;
    v = document.createElement('div'); v.id = id; v.className = 'view';
    v.innerHTML = '<div class="kt549" id="_kt549-' + k + '"></div>';
    v.addEventListener('click', (e) => {
      const o = e.target.closest('[data-kt-opna]'); if (o) { opnaProfil(o.getAttribute('data-kt-opna'), k); return; }
      const r = e.target.closest('[data-kt-reikn]'); if (r) {
        if (window.GeraReikning && GeraReikning.opna) GeraReikning.opna(+r.getAttribute('data-kt-reikn'), { kerfi: k, teg: 'utkall' });
        else toast('Gera reikning (548) er ekki hlaðið');
        return;
      }
      if (e.target.closest('[data-kt="endur"]')) saekja(k);
    });
    document.body.appendChild(v);
    return v;
  }
  function open(k) {
    css(); ensureView(k);
    const id = 'view-' + lykill(k);
    document.querySelectorAll('.view,[id^="view-"]').forEach((x) => { if (x.id !== id) { x.style.display = 'none'; x.classList.remove('active'); } });
    const v = document.getElementById(id); v.style.display = 'block'; v.classList.add('active');
    document.querySelectorAll('.vnav-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-view') === lykill(k)));
    try { localStorage.setItem('lastView', lykill(k)); } catch (_) {}
    try { if ((location.hash || '').replace(/^#/, '') !== lykill(k)) history.replaceState(null, '', '#' + lykill(k)); } catch (_) {}
    teikna(k);
    const g = S.gogn[k];
    if (!g || Date.now() - g.t > 60000) saekja(k);
  }
  function hideAll() { Object.keys(KERFI).forEach((k) => { const v = document.getElementById('view-' + lykill(k)); if (v) { v.style.display = 'none'; v.classList.remove('active'); } }); }
  function patchSwitchView() {
    if (!window.App) { setTimeout(patchSwitchView, 150); return; }
    if (window.App._kt549Patched) return;
    const orig = window.App.switchView;
    window.App.switchView = function (view) {
      const k = kerfiUrLykli(view);
      if (k) { open(k); return; }
      const r = orig ? orig.apply(this, arguments) : undefined;
      hideAll();
      return r;
    };
    for (const p in orig) { try { window.App.switchView[p] = orig[p]; } catch (_) {} }
    window.App._kt549Patched = true;
  }
  function boot() {
    patchSwitchView();
    const fra = () => kerfiUrLykli((location.hash || '').replace(/^#/, ''));
    if (fra()) setTimeout(() => { const k = fra(); if (k) { if (window.App && App.switchView) App.switchView(lykill(k)); else open(k); } }, 300);
    window.addEventListener('hashchange', () => { const k = fra(); if (k) { const v = document.getElementById('view-' + lykill(k)); if (!(v && v.classList.contains('active'))) open(k); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.KerfiThjonustulisti = {
    opna: (k) => { if (!KERFI[k]) return; if (window.App && App.switchView) App.switchView(lykill(k)); else open(k); },
    endurhlada: () => Object.keys(KERFI).forEach((k) => { if (S.gogn[k]) saekja(k); }),
    version: '549'
  };
  console.log('[549] Kerfisþjónusta — úðakerfi og stigleiðsla');
})();
