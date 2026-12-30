/* === BÍLSTJÓRI: TÆKJAHÓPAR Á SPJALDTÖLVU (444) — 07.10.2026 ================
 *
 * Agnar: „setja nokkuð þægilegt tablet viðmót í anda Ársskoðun company profile …
 * en með meiri fókus bara á að geta hakað við tækin nokkuð þægilega“ — og
 * tæki eru FJÖLDI, ekki raðnúmer (project_taeki_eru_fjoldi).
 *
 * Tækjalistinn í fyrirtækjaspjaldi Bílstjóra (219 → #_bs-units) er eitt spjald
 * per tæki með fimm tökkum hvert: 19 tæki = 95 takkar og þrír skjáir af skruni.
 * Á ≥900 px leggst þetta ofan á: HÓPAR eftir tegund + stærð — „ABC Duft 6 kg × 12“
 * — með einum grænum „Haka við öll“, framvindustiku og teljurum Hleðsla · Nýtt ·
 * Ónýtt (− n +) sem taka frá úr hópnum. Örin ▾ sýnir tækin í hópnum eins og áður.
 *
 * ENGIN NÝ SKRIFLEIÐ. Hver aðgerð hér SMELLIR á takkana sem 219 teiknaði (._bs-uact,
 * ._bs-usvc, ._bs-uonytt) — sömu föll, sömu skrif (uttaeki.status um arsSave /
 * þjónustuval um 131), sama endurteikning. „Haka við öll“ smellir einu í einu og
 * bíður eftir endurteikningu 219 á milli, því ✓ Yfirfarið er async skrif.
 *
 * Síminn (<900 px) sér ekkert af þessu. Ekkert hreyfist í 219.
 * ========================================================================== */
(() => {
  if (window.__bsTaekjahopar444) return;
  window.__bsTaekjahopar444 = true;

  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif';
  const LITIR = {
    duft:   { bg: 'linear-gradient(145deg,#040d1f 0%,#0c2454 24%,#1b4596 48%,#0a1e47 72%,#030916 100%)', bd: 'rgba(96,165,250,.48)', bar: '#2563eb' },
    co2:    { bg: 'linear-gradient(145deg,#180305 0%,#4f090e 24%,#8f141d 48%,#3f060a 72%,#120204 100%)', bd: 'rgba(248,113,113,.48)', bar: '#dc2626' },
    vatn:   { bg: 'linear-gradient(145deg,#031617 0%,#093d3f 24%,#126b6e 48%,#083234 72%,#021011 100%)', bd: 'rgba(45,212,191,.48)', bar: '#0d9488' },
    slang:  { bg: 'linear-gradient(145deg,#0d0f14 0%,#1f2533 24%,#333d52 48%,#171c26 72%,#090b0f 100%)', bd: 'rgba(248,113,113,.42)', bar: '#dc2626' },
    reyk:   { bg: 'linear-gradient(145deg,#171204 0%,#3d2d08 24%,#705310 48%,#302306 72%,#0f0b03 100%)', bd: 'rgba(251,191,36,.48)', bar: '#d97706' },
    teppi:  { bg: 'linear-gradient(145deg,#240608 0%,#590f14 24%,#8c1820 48%,#470b10 72%,#170405 100%)', bd: 'rgba(252,165,165,.42)', bar: '#b91c1c' },
    annad:  { bg: 'linear-gradient(145deg,#171204 0%,#3d2d08 24%,#705310 48%,#302306 72%,#0f0b03 100%)', bd: 'rgba(253,224,71,.42)', bar: '#ca8a04' }
  };

  function css() {
    const H = 'html body ._bs-sheet #_bs-hopar';
    return [
      'html body ._bs-sheet._hopar-on #_bs-units{display:none!important}',
      'html body ._bs-sheet._hopar-on._hopar-opin #_bs-units{display:block!important}',
      'html body ._bs-sheet._hopar-opin #_bs-units .dev:not(._hop-syna){display:none!important}',
      'html body ._bs-sheet._bs-locked #_bs-hopar button[data-hp]:not([data-hp="syn"]):not([data-hp="opna"]),html body ._bs-sheet._bs-locked ._bs-delunit{pointer-events:none;opacity:.5}',
      H + '{display:flex;flex-direction:column;gap:8px;padding:10px 10px 6px;font-family:' + SANS + ';touch-action:pan-y}',
      H + ' .hp-modes{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;background:#0f172a;padding:4px;border-radius:10px}',
      H + ' .hp-modes button{border:0;background:transparent;color:#94a3b8;padding:8px 4px;border-radius:7px;font:700 12px ' + SANS + ';cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      H + ' .hp-modes button._on{background:#fff;color:#0f172a;box-shadow:0 2px 6px rgba(0,0,0,.35)}',
      H + ' .hp-swipe-hint{text-align:center;font:600 10.5px ' + MONO + ';color:#64748b;margin:-2px 0 2px}',
      H + ' .hp-haus{display:flex;align-items:center;gap:10px;padding:4px 2px 6px;flex-wrap:wrap}',
      H + ' .hp-haus .k{font-family:' + MONO + ';font-size:10px;letter-spacing:.16em;color:#6b7483}',
      H + ' .hp-haus .fr{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:#11141c}',
      H + ' .hp-stika{width:110px;height:8px;border-radius:4px;background:#0f172a;border:1px solid rgba(15,23,42,.25);overflow:hidden;box-shadow:inset 0 1px 2px rgba(0,0,0,.45)}',
      H + ' .hp-stika i{display:block;height:100%;background:linear-gradient(90deg,#16a34a,#4ade80);box-shadow:0 0 8px rgba(74,222,128,.55)}',
      H + ' .hp-oll{margin-left:auto;height:38px;padding:0 12px;border-radius:8px;border:1px solid rgba(74,222,128,.45);background:linear-gradient(145deg,#041f10 0%,#0b4a26 42%,#15753e 55%,#073018 100%);color:#fff;font:700 12.5px ' + SANS + ';cursor:pointer;box-shadow:inset 0 1px 0 rgba(167,243,208,.3),0 4px 10px -4px rgba(5,46,22,.6)}',
      H + ' .hp-oll:disabled{opacity:.55;cursor:default}',
      H + ' .hp{position:relative;border-radius:11px;background:linear-gradient(180deg,#ffffff,#f7f9fc);border:1px solid rgba(15,23,42,.18);border-left:4px solid var(--hp-bar,#334155);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 4px 12px -6px rgba(15,23,42,.28);overflow:hidden}',
      H + ' .hp._ok{border-color:rgba(22,163,74,.55);border-left-color:#16a34a;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 1px rgba(22,163,74,.2),0 6px 14px -6px rgba(21,128,61,.25)}',
      H + ' .hp-r{display:grid;grid-template-columns:26px 38px minmax(0,1fr) 120px auto auto;align-items:center;gap:8px;padding:10px 11px}',
      H + ' .hp-ik{width:38px;height:38px;border-radius:9px;display:flex;align-items:center;justify-content:center;flex:none;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),inset 0 -1px 0 rgba(0,0,0,.45),0 3px 8px -2px rgba(0,0,0,.45)}',
      H + ' .hp-nm{font-weight:700;font-size:14.5px;line-height:1.15;color:#0f172a}',
      H + ' .hp-nm span{font-weight:600;color:#475569;font-family:' + MONO + ';font-size:13px}',
      H + ' .hp-su{font-family:' + MONO + ';font-size:11px;color:#64748b;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      H + ' .hp-fr{display:flex;flex-direction:column;gap:4px}',
      H + ' .hp-fr .t{font-family:' + MONO + ';font-size:11px;color:#1e293b}',
      H + ' .hp-fr .t b{font-size:13px}',
      H + ' .hp-fr .hp-stika{width:auto;height:6px}',
      H + ' .hp-ok{height:42px;padding:0 12px;border-radius:9px;border:1px solid rgba(74,222,128,.45);background:linear-gradient(145deg,#041f10 0%,#0b4a26 42%,#15753e 55%,#073018 100%);color:#fff;font:700 13px ' + SANS + ';cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;box-shadow:inset 0 1px 0 rgba(167,243,208,.3),0 4px 10px -4px rgba(5,46,22,.55)}',
      H + ' .hp-ok._bu{background:linear-gradient(180deg,#fdfdfe,#e3e7ee);color:#0f5c33;border-color:#86efac;box-shadow:inset 0 1px 0 #fff}',
      H + ' .hp-ok:disabled{opacity:.5;cursor:default}',
      H + ' .hp-opna{width:38px;height:42px;border-radius:9px;border:1px solid rgba(15,23,42,.2);background:linear-gradient(180deg,#ffffff,#edf1f7);font-size:15px;color:#334155;cursor:pointer;box-shadow:inset 0 1px 0 #fff}',
      H + ' .hp-tel{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;padding:0 11px 11px}',
      H + ' .tel{display:flex;align-items:center;height:42px;border-radius:9px;border:1px solid rgba(15,23,42,.18);background:linear-gradient(180deg,#f8fafc,#eef2f7);overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.8)}',
      H + ' .tel .l{flex:1;padding:0 9px;font-size:12px;font-weight:700;color:#1e293b;white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis}',
      H + ' .tel .l small{display:block;font-weight:500;font-size:9.5px;color:#64748b}',
      H + ' .tel button{width:36px;height:42px;border:0;border-left:1px solid rgba(15,23,42,.14);background:linear-gradient(180deg,#ffffff,#f1f5f9);font:700 18px ' + SANS + ';color:#0f172a;cursor:pointer;flex:none}',
      H + ' .tel button:disabled{color:#cbd5e1;cursor:default}',
      H + ' .tel b{width:28px;text-align:center;font-family:' + MONO + ';font-size:14px;border-left:1px solid rgba(15,23,42,.14);height:42px;display:inline-flex;align-items:center;justify-content:center;background:#fff;flex:none}',
      H + ' .tel._yfirfarid._on{border-color:#15803d;background:linear-gradient(145deg,#041f10,#0b4a26);box-shadow:inset 0 1px 0 rgba(167,243,208,.25)}' + H + ' .tel._yfirfarid._on .l,' + H + ' .tel._yfirfarid._on .l small{color:#ecfdf5}' + H + ' .tel._yfirfarid._on b{color:#15803d;background:#ecfdf5}',
      H + ' .tel._hledsla._on{border-color:#b45309;background:linear-gradient(145deg,#241502,#6b3f06);box-shadow:inset 0 1px 0 rgba(253,230,138,.25)}' + H + ' .tel._hledsla._on .l,' + H + ' .tel._hledsla._on .l small{color:#fef3c7}' + H + ' .tel._hledsla._on b{color:#b45309;background:#fffbeb}',
      H + ' .tel._nytt._on{border-color:#1d4ed8;background:linear-gradient(145deg,#040d1f,#123273);box-shadow:inset 0 1px 0 rgba(147,197,253,.28)}' + H + ' .tel._nytt._on .l,' + H + ' .tel._nytt._on .l small{color:#eff6ff}' + H + ' .tel._nytt._on b{color:#1d4ed8;background:#eff6ff}',
      H + ' .tel._verkstaedi._on{border-color:#d97706;background:linear-gradient(145deg,#241502,#7c2d12);box-shadow:inset 0 1px 0 rgba(253,230,138,.28)}' + H + ' .tel._verkstaedi._on .l,' + H + ' .tel._verkstaedi._on .l small{color:#ffedd5}' + H + ' .tel._verkstaedi._on b{color:#b45309;background:#fff7ed}',
      H + ' .hp-verk{display:inline-flex;align-items:center;gap:5px;margin-top:3px;font-family:' + MONO + ';font-size:10.5px;color:#1d4ed8}',
      H + ' .hp-ars{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 10px;border-radius:10px;background:#fff;border:1px solid rgba(20,24,34,.14)}',
      H + ' .hp-ars .k{font-family:' + MONO + ';font-size:10px;letter-spacing:.16em;color:#6b7483;margin-right:4px}',
      H + ' .hp-ars .yr{display:inline-flex;align-items:center;gap:5px;height:36px;padding:0 11px;border-radius:7px;border:1px solid rgba(20,24,34,.2);background:linear-gradient(180deg,#fdfdfe,#e3e7ee);font-family:' + MONO + ';font-size:12.5px;font-weight:700;color:#3a4250;cursor:pointer}',
      H + ' .hp-ars .yr::before{content:"";width:7px;height:7px;border-radius:50%;background:rgba(0,0,0,.14)}',
      H + ' .hp-ars .yr._lit{background:linear-gradient(180deg,#1f9d5a,#0f6e3a);color:#fff;border-color:#0c5e30}' + H + ' .hp-ars .yr._lit::before{background:#7df0b4;box-shadow:0 0 5px rgba(125,240,180,.9)}',
      H + ' .hp-ars .vinnsla{margin-left:auto;height:40px;padding:0 14px;border-radius:7px;border:1px solid rgba(20,24,34,.2);background:linear-gradient(180deg,#fdfdfe,#e3e7ee);font:700 13px ' + SANS + ';color:#525b6b;cursor:pointer}',
      H + ' .hp-ars .vinnsla._on{background:linear-gradient(180deg,#1f9d5a,#0f6e3a);color:#fff;border-color:#0c5e30;box-shadow:inset 0 1px 0 rgba(255,255,255,.25)}',
      /* Vinnublað (pappírshamur — dark metallic) */
      H + ' .vb-tbl{background:#fff;border:1px solid rgba(15,23,42,.22);border-radius:11px;overflow:hidden;box-shadow:0 4px 12px -6px rgba(15,23,42,.28)}',
      H + ' .vb-head{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 54px 54px 54px;align-items:center;gap:4px;background:#0b0e15;color:#fff;padding:8px 6px;font:700 10.5px ' + MONO + ';text-align:center;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -1px 0 rgba(0,0,0,.55)}',
      H + ' .vb-head .vb-t{text-align:left;display:flex;align-items:center;gap:7px;min-width:0}',
      H + ' .vb-head .vb-nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:' + SANS + ';font-size:12.5px;font-weight:700;text-shadow:0 1px 2px rgba(0,0,0,.5)}',
      H + ' .vb-yall{margin-left:auto;border:1px solid rgba(110,231,183,.55);background:linear-gradient(145deg,#041f10,#15753e);color:#fff;border-radius:6px;padding:3px 8px;font:700 10.5px ' + SANS + ';cursor:pointer;white-space:nowrap;flex:none;box-shadow:inset 0 1px 0 rgba(255,255,255,.2)}',
      H + ' .vb-yall:disabled{opacity:.48;cursor:default}',
      H + ' .vb-del,.hp-del{width:26px;height:26px;padding:0;border-radius:7px;border:1px solid #fecaca;background:#fef2f2;color:#b91c1c;font:800 12px ' + SANS + ';cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex:none}',
      H + ' .vb-del:hover,.hp-del:hover{background:#fee2e2}',
      H + ' .vb-row{display:grid;grid-template-columns:24px minmax(0,1fr) 54px 54px 54px;align-items:center;gap:4px;padding:6px 6px;border-top:1px solid #e2e8f0}',
      H + ' .vb-row .vb-del{width:24px;height:24px;font-size:11px}',
      H + ' .vb-row:nth-child(even){background:#f8fafc}',
      H + ' .vb-mid{min-width:0;display:flex;flex-direction:column;gap:2px}',
      H + ' .vb-top{display:flex;align-items:baseline;gap:4px;min-width:0}',
      H + ' .vb-num{font:600 10px ' + MONO + ';color:#64748b;flex:none}',
      H + ' .vb-id{font:400 8.5px ' + MONO + ';color:#b0b8c4;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}',
      H + ' .vb-note{width:100%;box-sizing:border-box;height:22px;padding:0 2px;border:0;border-bottom:1.5px dotted #cbd5e1;border-radius:0;background:transparent;font:500 12px ' + SANS + ';color:#0f172a;outline:none;transition:border-color .15s,background-color .15s}',
      H + ' .vb-note:focus{border-bottom:1.5px solid #2563eb;background:rgba(239,246,255,.45)}',
      H + ' .vb-note.saved{border-bottom-color:#16a34a;background:rgba(240,253,244,.65)}',
      H + ' .vb-note.err{border-bottom-color:#dc2626;background:rgba(254,242,242,.65)}',
      H + ' .vb-chk{height:44px;border-radius:8px;border:1.5px solid #cbd5e1;background:linear-gradient(180deg,#fff,#f1f5f9);font:800 14px ' + MONO + ';color:#64748b;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 1px 0 #fff}',
      H + ' .vb-chk.y.on{background:linear-gradient(145deg,#041f10,#15753e);border-color:#22c55e;color:#fff;box-shadow:inset 0 1px 0 rgba(167,243,208,.35)}',
      H + ' .vb-chk.h.on{background:linear-gradient(145deg,#040d1f,#1d4ed8);border-color:#60a5fa;color:#fff;box-shadow:inset 0 1px 0 rgba(191,219,254,.35)}',
      H + ' .vb-chk.v.on{background:linear-gradient(145deg,#241502,#b45309);border-color:#fbbf24;color:#fff;box-shadow:inset 0 1px 0 rgba(253,230,138,.35)}',
      '@media (max-width:899px){' +
        H + ' .hp-ars{display:none!important}' +
        H + ' .hp-r{grid-template-columns:26px 38px minmax(0,1fr);gap:8px}' +
        H + ' .hp-fr{grid-column:1 / -1}' +
        H + ' .hp-ok{grid-column:1 / span 2;width:100%}' +
        H + ' .hp-tel{grid-template-columns:1fr;gap:5px}' +
      '}',
    ].join('\n');
  }
  function injectCss() {
    if (document.getElementById('_bshopar-css')) return;
    const st = document.createElement('style'); st.id = '_bshopar-css'; st.textContent = css();
    (document.head || document.documentElement).appendChild(st);
  }

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]);
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* Lesa hvert tæki úr DOM 219 — stöður ERU takkarnir. */
  function lesa(units) {
    return Array.from(units.querySelectorAll('.dev')).map(d => {
      const name = (d.querySelector('.dev__name') || {}).textContent || 'Tæki';
      const meta = (d.querySelector('.dev__meta') || {}).textContent || '';
      const rawSize = meta.split(' · ')[0] || '';
      const serial = (meta.split(' · ')[1] || '').trim();
      const isSlang = /slang|kefli/i.test(name);
      const isReyk = /reyk|skynjar/i.test(name);
      const gName = isSlang ? 'Brunaslanga' : isReyk ? 'Reykskynjari' : name.trim();
      const gSize = (isSlang || isReyk) ? '' : rawSize.trim();
      const key = (isSlang || isReyk) ? ('GRP|' + gName) : (gName + '|' + gSize);
      const yf = d.querySelector('._bs-uact[data-act="yfirfarid"]');
      const vs = d.querySelector('._bs-uact[data-act="verkstaedi"]');
      const on = d.querySelector('._bs-uonytt');
      const del = d.querySelector('._bs-delunit');
      const svcOn = d.querySelector('._bs-usvc.is-on');
      return { el: d, id: (yf && yf.dataset.id) || '', key: key, name: gName, size: gSize, serial: serial || (isSlang || isReyk ? rawSize.trim() : ''), loc: d.dataset.loc || '',
        yf: !!(yf && yf.classList.contains('is-on')), vs: !!(vs && vs.classList.contains('is-on')),
        onytt: !!(on && on.classList.contains('is-on')), svc: svcOn ? svcOn.dataset.v : 'yfirferd',
        btnYf: yf, btnVs: vs, btnOn: on, btnDel: del, btnSvc: v => d.querySelector('._bs-usvc[data-v="' + v + '"]') };
    });
  }
  function litur(name) {
    const n = name.toLowerCase();
    if (/co2|co₂|kolsýr/.test(n)) return LITIR.co2;
    if (/vatn|froð|frod/.test(n)) return LITIR.vatn;
    if (/slang|kefli/.test(n)) return LITIR.slang;
    if (/reyk|skynjar/.test(n)) return LITIR.reyk;
    if (/teppi/.test(n)) return LITIR.teppi;
    if (/duft/.test(n)) return LITIR.duft;
    return LITIR.annad;
  }
  function ikonSvg(name) {
    const n = name.toLowerCase();
    if (/slang|kefli/.test(n)) {
      return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="8" stroke="#f87171" stroke-width="2.6"/>' +
        '<circle cx="12" cy="12" r="4.3" stroke="#fca5a5" stroke-width="1.8"/>' +
        '<circle cx="12" cy="12" r="1.6" fill="#fff"/>' +
        '<path d="M18 16v4h3" stroke="#e2e8f0" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
    }
    if (/reyk|skynjar/.test(n)) {
      return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
        '<ellipse cx="12" cy="11" rx="9" ry="4.5" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.2"/>' +
        '<ellipse cx="12" cy="14" rx="6.5" ry="2.6" fill="#cbd5e1"/>' +
        '<circle cx="15" cy="11" r="1.3" fill="#ef4444"/>' +
        '<path d="M8 18c0-1 1-1.5 1-2.5M12 19c0-1 1-1.5 1-2.5M16 18c0-1 1-1.5 1-2.5" stroke="#94a3b8" stroke-width="1.4" stroke-linecap="round"/>' +
      '</svg>';
    }
    if (/teppi/.test(n)) {
      return '<svg width="20" height="22" viewBox="0 0 20 24" fill="none" aria-hidden="true">' +
        '<rect x="3" y="3" width="14" height="18" rx="2.5" fill="#ef4444" stroke="#fecaca" stroke-width="1.2"/>' +
        '<path d="M7 9h6M7 13h6M10 17v3" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>' +
      '</svg>';
    }
    const isCo2 = /co2|co₂|kolsýr/.test(n);
    const bodyFill = isCo2 ? '#1f0709' : /vatn|froð|frod/.test(n) ? '#062c2e' : '#081b3d';
    return '<svg width="24" height="26" viewBox="0 0 24 26" fill="none" aria-hidden="true">' +
      '<path d="M9.5 2.5h5l2.5-1M12 2.5v3" stroke="#e2e8f0" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="13.8" cy="5.2" r="1.4" fill="#22c55e" stroke="#e2e8f0" stroke-width=".7"/>' +
      (isCo2
        ? '<path d="M9.5 5 3.5 7.5v3.5L9.5 8.5Z" fill="#090b10" stroke="#e2e8f0" stroke-width="1"/>'
        : '<path d="M9.5 5.5 5 9.5v4" stroke="#e2e8f0" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>') +
      '<rect x="7.5" y="6.8" width="9" height="15.5" rx="3.5" fill="' + bodyFill + '" stroke="rgba(255,255,255,.82)" stroke-width="1.2"/>' +
      '<path d="M9.5 9.5v10" stroke="rgba(255,255,255,.28)" stroke-width="1.4" stroke-linecap="round"/>' +
      '<rect x="9.5" y="12.2" width="5" height="4.2" rx=".8" fill="rgba(255,255,255,.85)"/>' +
      '<path d="M16.5 11.5c1.3 1.8 1.3 4.4 0 6.2" stroke="#f97316" stroke-width="1.6" stroke-linecap="round"/>' +
    '</svg>';
  }
  function ikon(name) {
    const l = litur(name);
    return '<span class="hp-ik" style="background:' + l.bg + ';border:1px solid ' + l.bd + '">' + ikonSvg(name) + '</span>';
  }
  window.BsTaekiTheme = { litur, ikonSvg };

  /* Félagið á spjaldinu. 30.12.2026: STAÐURINN er lesinn af spjaldinu sjálfu (219 setur data-bs-stadur = fyrirtaeki.id).
   * Hér var kennitalan lesin úr hausnum og FYRSTA félagið sem bar hana tekið: hjá kennitölu með marga staði lenti
   * „Síðast farið“ og „Í vinnslu“ þá á systurstað (skrifin fara á arsskodun_customers[id]). Kennitalan er aðeins varaleið
   * og aðeins þegar nákvæmlega EINN staður ber hana; annars er engu skilað og ársröndin teiknast ekki. Aldrei giskað. */
  /* veljaFelag:byrjun */
  function veljaFelag(listi, coId, kt) {
    const L = Array.isArray(listi) ? listi : [];
    if (coId != null && String(coId) !== '') return L.find(c => String(c.id) === String(coId)) || null;
    const d = String(kt || '').replace(/\D/g, '');
    if (d.length !== 10) return null;
    const hitt = L.filter(c => String(c.kennitala || '').replace(/\D/g, '') === d);
    return hitt.length === 1 ? hitt[0] : null;
  }
  /* veljaFelag:endir */
  function felag() {
    const sheet = document.querySelector('._bs-sheet'); if (!sheet) return null;
    const m = ((sheet.querySelector('.topbar') || {}).textContent || '').match(/kt\.\s*([\d-]{6,11})/);
    return veljaFelag((window.Companies && Companies.list) || [], sheet.dataset.bsStadur, m ? m[1] : '');
  }
  function ars(c) { try { return (AppSettings.path('arsskodun_customers') || {})[String(c.id)] || {}; } catch (_) { return {}; } }
  // SAMA skrifleið og 219 arsSave(): AppSettings.save({ arsskodun_customers: { [id]: patch } }) — samstillt skrifstofa ↔ bílstjóri.
  async function arsSkrifa(c, patch) {
    try { const ok = await AppSettings.save({ arsskodun_customers: { [String(c.id)]: patch } }); if (!ok) throw new Error('save=false'); return true; }
    catch (e) { alert('Vistun mistókst — reyndu aftur. (' + (e.message || e) + ')'); return false; }
  }
  function arsHtml() {
    const c = felag(); if (!c) return '';
    const a = ars(c), cy = new Date().getFullYear();
    const last = +a.last_year_inspected || 0, vinnsla = +a.field_inspected_year === cy;
    const yrs = [cy - 4, cy - 3, cy - 2, cy - 1, cy].map(y => '<button type="button" class="yr' + (last === y ? ' _lit' : '') + '" data-hp="ar" data-y="' + y + '" title="Síðast farið ' + y + '">' + String(y).slice(2) + '</button>').join('');
    return '<div class="hp-ars"><span class="k">SÍÐAST FARIÐ</span>' + yrs +
      '<button type="button" class="vinnsla' + (vinnsla ? ' _on' : '') + '" data-hp="vinnsla" title="Ýta aftur til að taka úr">' + (vinnsla ? '✓ Í vinnslu / búið ' + cy : '✓ Merkja í vinnslu / búið') + '</button></div>';
  }

  let opnir = new Set();     // hópar sem sýna tækin sín (lifir milli endurteikninga)
  const MODES = ['vinnublad', 'hopar', 'taeki'];
  // Valin sýn er á þjóninum (472 Vidmot); gamli lykillinn 'sk_bs_syna' er aðeins lesinn sem upphafsgildi.
  function lesaSyn() {
    let gamalt = null;
    try { gamalt = localStorage.getItem('sk_bs_syna'); } catch (_) {}
    const s = window.Vidmot ? Vidmot.lesaTaeki('bilstjori.syn', gamalt) : gamalt;
    return MODES.includes(s) ? s : (innerWidth < 900 ? 'vinnublad' : 'hopar');
  }
  function vistaSyn() { if (window.Vidmot) Vidmot.setjaTaeki('bilstjori.syn', syna); }
  let syna = lesaSyn();
  let bid = false;           // „Haka við öll“ í gangi

  function ensureBox(units) {
    let box = document.getElementById('_bs-hopar');
    if (!box) {
      box = document.createElement('div');
      box.id = '_bs-hopar';
      units.parentNode.insertBefore(box, units);
      box.addEventListener('click', smellur);
      box.addEventListener('change', async e => {
        const inp = e.target.closest('.vb-note');
        if (!inp) return;
        const uid = inp.dataset.uid || '';
        const val = inp.value.trim();
        inp.classList.remove('saved', 'err');
        const unitsEl = document.getElementById('_bs-units');
        if (unitsEl && uid) {
          const dev = unitsEl.querySelector('.dev[data-uid="' + uid + '"]');
          if (dev) dev.dataset.loc = val;
        }
        try {
          if (window.BsUnitLoc && typeof window.BsUnitLoc.save === 'function' && uid) {
            await window.BsUnitLoc.save(uid, val);
          }
          inp.classList.add('saved');
          setTimeout(() => inp.classList.remove('saved'), 1200);
        } catch (err) {
          console.error('[bilstjori] vista staðsetningu brást', err);
          inp.classList.add('err');
        }
      });
      // Strjúka vinstri / hægri til að skipta um skráningarham
      const card = units.parentNode;
      let sx = 0, sy = 0, drag = false;
      card.addEventListener('pointerdown', e => {
        if (e.target && e.target.closest('input,button,textarea')) { drag = false; return; }
        sx = e.clientX; sy = e.clientY; drag = true;
      }, { passive: true });
      card.addEventListener('pointerup', e => {
        if (!drag) return; drag = false;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          const i = MODES.indexOf(syna);
          const ni = Math.max(0, Math.min(MODES.length - 1, i + (dx < 0 ? 1 : -1)));
          if (ni !== i) { syna = MODES[ni]; vistaSyn(); teikna(); }
        }
      }, { passive: true });
    }
    return box;
  }

  function teikna() {
    syna = lesaSyn();   // val af annarri vél tekur gildi við næstu teikningu
    const ae = document.activeElement;
    if (ae && ae.classList && ae.classList.contains('vb-note')) return;
    const sheet = document.querySelector('._bs-sheet');
    const units = document.getElementById('_bs-units');
    if (!sheet || !units) return;
    const taeki = lesa(units);
    if (!taeki.length) { sheet.classList.remove('_hopar-on', '_hopar-opin'); const g = document.getElementById('_bs-hopar'); if (g) g.remove(); return; }

    const hopar = [];
    taeki.forEach(t => { let h = hopar.find(x => x.key === t.key); if (!h) { h = { key: t.key, name: t.name, size: t.size, t: [] }; hopar.push(h); } h.t.push(t); });
    const yfA = taeki.filter(t => t.yf).length;
    let html = alltHtml(taeki);

    if (syna === 'taeki') {
      const box = ensureBox(units);
      if (box._h !== html) { box.innerHTML = html; box._h = html; }
      sheet.classList.remove('_hopar-on', '_hopar-opin');
      return;
    }

    if (syna === 'vinnublad') {
      html += '<div class="hp-haus"><span class="k">VINNUBLAÐ</span><span class="fr">Yfirfarin ' + yfA + ' / ' + taeki.length +
        '<span class="hp-stika"><i style="width:' + Math.round(yfA / taeki.length * 100) + '%"></i></span></span>' +
        '<button class="hp-oll" type="button" data-hp="oll"' + (bid || yfA === taeki.length ? ' disabled' : '') + '>' + (bid ? '⏳…' : '✓ Öll Y') + '</button></div>';
      hopar.forEach(h => {
        const allOk = h.t.every(t => t.yf);
        const l = litur(h.name);
        html += '<div class="vb-tbl"><div class="vb-head" style="background:' + l.bg + '">' +
          '<span class="vb-t">' + ikonSvg(h.name) + '<span class="vb-nm">' + esc(h.name) + (h.size ? ' ' + esc(h.size) : '') + ' (' + h.t.length + ')</span>' +
          '<button type="button" class="vb-yall" data-hp="ok" data-key="' + esc(h.key) + '"' + (bid || allOk ? ' disabled' : '') + '>✓ Öll Y</button></span>' +
          '<span title="Yfirfarið">Y</span><span title="Hleðsla">H</span><span title="Á verkstæði">V</span></div>';
        h.t.forEach((t, idx) => {
          const hlOn = !t.onytt && t.svc === 'hledsla';
          const noteVal = /,\s*\d{3}\b/.test(t.loc) ? '' : t.loc;
          html += '<div class="vb-row">' +
            '<button type="button" class="vb-del" data-hp="vbdel" data-uid="' + esc(t.id) + '" title="Eyða tæki" aria-label="Eyða tæki">✕</button>' +
            '<div class="vb-mid"><div class="vb-top"><span class="vb-num">#' + (idx + 1) + '</span>' +
              (t.serial ? '<span class="vb-id" title="' + esc(t.serial) + '">' + esc(t.serial) + '</span>' : '') +
              (t.onytt ? '<span style="color:#b91c1c;font-size:10px;font-weight:700">(Ónýtt)</span>' : '') + '</div>' +
              '<input type="text" class="vb-note" data-uid="' + esc(t.id) + '" value="' + esc(noteVal) + '" aria-label="Athugasemd"></div>' +
            '<button type="button" class="vb-chk y' + (t.yf ? ' on' : '') + '" data-hp="vby" data-uid="' + esc(t.id) + '" aria-label="Yfirfarið">' + (t.yf ? '✓' : 'Y') + '</button>' +
            '<button type="button" class="vb-chk h' + (hlOn ? ' on' : '') + '" data-hp="vbh" data-uid="' + esc(t.id) + '" aria-label="Hleðsla">H</button>' +
            '<button type="button" class="vb-chk v' + (t.vs ? ' on' : '') + '" data-hp="vbv" data-uid="' + esc(t.id) + '" aria-label="Á verkstæði">V</button>' +
          '</div>';
        });
        html += '</div>';
      });
      const box = ensureBox(units);
      if (box._h !== html) { box.innerHTML = html; box._h = html; }
      sheet.classList.add('_hopar-on');
      sheet.classList.remove('_hopar-opin');
      return;
    }

    html += arsHtml() + '<div class="hp-haus"><span class="k">TÆKJALISTI</span><span class="fr">Yfirfarin ' + yfA + ' / ' + taeki.length +
      '<span class="hp-stika"><i style="width:' + Math.round(yfA / taeki.length * 100) + '%"></i></span></span>' +
      '<button class="hp-oll" type="button" data-hp="oll"' + (bid || yfA === taeki.length ? ' disabled' : '') + '>' + (bid ? '⏳ Haka við…' : 'Haka við öll sem yfirfarin') + '</button></div>';
    hopar.forEach(h => {
      const n = h.t.length, yf = h.t.filter(t => t.yf).length, vs = h.t.filter(t => t.vs).length;
      const hl = h.t.filter(t => !t.onytt && t.svc === 'hledsla').length, ny = h.t.filter(t => !t.onytt && t.svc === 'nyitt').length, on = h.t.filter(t => t.onytt).length;
      const allOk = yf === n;
      const afgr = yf + vs; // tæki sem hafa fengið stöðu
      const opinn = opnir.has(h.key);
      if (opinn) h.t.forEach(t => t.el.classList.add('_hop-syna')); else h.t.forEach(t => t.el.classList.remove('_hop-syna'));
      const serials = h.t.map(t => ((t.el.querySelector('.dev__meta') || {}).textContent || '').split(' · ')[1]).filter(Boolean);
      const sub = serials.length ? serials[0] + (serials.length > 1 ? ' … ' + serials[serials.length - 1] : '') : (h.size || '');
      const tel = (k, v, lbl, small, minus, plus) => '<div class="tel _' + k + (v ? ' _on' : '') + '"><span class="l">' + lbl + '<small>' + small + '</small></span>' +
        '<button type="button" data-hp="' + k + '-" data-key="' + esc(h.key) + '"' + (minus ? '' : ' disabled') + '>−</button><b>' + v + '</b>' +
        '<button type="button" data-hp="' + k + '+" data-key="' + esc(h.key) + '"' + (plus ? '' : ' disabled') + '>+</button></div>';
      html += '<div class="hp' + (afgr === n ? ' _ok' : '') + '" style="--hp-bar:' + litur(h.name).bar + '">' +
        '<div class="hp-r">' +
          '<button type="button" class="hp-del" data-hp="hpdel" data-key="' + esc(h.key) + '" title="' + (n === 1 ? 'Eyða tæki' : 'Opna og eyða tæki') + '" aria-label="Eyða tæki">✕</button>' +
          ikon(h.name) +
          '<div style="min-width:0"><div class="hp-nm">' + esc(h.name) + (h.size ? ' ' + esc(h.size) : '') + ' <span>× ' + n + '</span></div><div class="hp-su">' + esc(sub) + '</div>' +
            (vs ? '<span class="hp-verk">🔧 ' + vs + ' á verkstæði</span>' : '') + '</div>' +
          '<div class="hp-fr"><span class="t"><b>' + yf + '</b> / ' + n + ' yfirfarin</span><span class="hp-stika"><i style="width:' + Math.round(yf / n * 100) + '%"></i></span></div>' +
          '<button class="hp-ok' + (allOk ? ' _bu' : '') + '" type="button" data-hp="ok" data-key="' + esc(h.key) + '"' + (bid ? ' disabled' : '') + '>' + (allOk ? '✓ Öll yfirfarin' : '✓ Öll ' + n) + '</button>' +
          '<button class="hp-opna" type="button" data-hp="opna" data-key="' + esc(h.key) + '" title="Sýna hvert tæki">' + (opinn ? '▴' : '▾') + '</button></div>' +
        '<div class="hp-tel">' +
          tel('yfirfarid', yf, 'Yfirfarið', 'merkt yfirfarið', yf > 0, yf < n) +
          tel('hledsla', hl, 'Hleðsla', 'fara með í hleðslu', hl > 0, hl + ny + on < n) +
          tel('nytt', ny, 'Nýtt', 'selt í staðinn', ny > 0, hl + ny + on < n) +
          tel('verkstaedi', vs, 'Verkstæði', 'farið með á verkstæði', vs > 0, vs < n) +
        '</div></div>';
    });
    const box = ensureBox(units);
    if (box._h !== html) { box.innerHTML = html; box._h = html; }
    sheet.classList.add('_hopar-on');
    sheet.classList.toggle('_hopar-opin', opnir.size > 0);
  }
  function alltHtml(taeki) {
    return '<div class="hp-modes" role="tablist" aria-label="Skráningarhamur">' +
      '<button type="button" data-hp="syn" data-v="vinnublad"' + (syna === 'vinnublad' ? ' class="_on"' : '') + '>📋 Vinnublað</button>' +
      '<button type="button" data-hp="syn" data-v="hopar"' + (syna === 'hopar' ? ' class="_on"' : '') + '>📦 Hópar</button>' +
      '<button type="button" data-hp="syn" data-v="taeki"' + (syna === 'taeki' ? ' class="_on"' : '') + '>🔍 Eitt (' + taeki.length + ')</button>' +
      '</div><div class="hp-swipe-hint">⇄ Strjúktu til hliðar til að skipta um form</div>';
  }

  /* Bíða eftir að 219 endurteikni #_bs-units (draw() skiptir um innerHTML). */
  function bidaTeikningar() {
    return new Promise(res => {
      const units = document.getElementById('_bs-units'); if (!units) return res();
      const mo = new MutationObserver(() => { mo.disconnect(); res(); });
      mo.observe(units, { childList: true });
      setTimeout(() => { mo.disconnect(); res(); }, 4000);
    });
  }
  async function hakaVidOll(key) {
    if (bid) return;
    bid = true; teikna();
    try {
      for (let i = 0; i < 200; i++) {
        const units = document.getElementById('_bs-units'); if (!units) break;
        const t = lesa(units).find(x => (!key || x.key === key) && !x.yf && !x.vs && x.btnYf);
        if (!t) break;
        const p = bidaTeikningar();
        t.btnYf.click();
        await p; await sleep(40);
      }
    } finally { bid = false; teikna(); }
  }
  function smellur(e) {
    const b = e.target.closest('[data-hp]'); if (!b) return;
    e.stopPropagation();
    const a = b.dataset.hp, key = b.dataset.key;
    if (a === 'syn') { syna = b.dataset.v; vistaSyn(); teikna(); return; }
    if (a === 'vbdel') {
      const units = document.getElementById('_bs-units');
      const t = lesa(units).find(x => x.id && x.id === b.dataset.uid);
      if (t && t.btnDel) t.btnDel.click();
      return;
    }
    if (a === 'hpdel') {
      const units = document.getElementById('_bs-units');
      const h = lesa(units).filter(x => x.key === key);
      if (h.length === 1 && h[0].btnDel) { h[0].btnDel.click(); return; }
      if (opnir.has(key)) opnir.delete(key); else opnir.add(key);
      teikna();
      return;
    }
    if (a === 'vby' || a === 'vbh' || a === 'vbv') {
      const units = document.getElementById('_bs-units');
      const t = lesa(units).find(x => x.id && x.id === b.dataset.uid);
      if (!t) return;
      if (a === 'vby' && t.btnYf) t.btnYf.click();
      else if (a === 'vbv' && t.btnVs) t.btnVs.click();
      else if (a === 'vbh') {
        const nextSvc = (!t.onytt && t.svc === 'hledsla') ? 'yfirferd' : 'hledsla';
        const btn = t.btnSvc(nextSvc);
        if (btn) btn.click();
      }
      return;
    }
    if (a === 'ar' || a === 'vinnsla') {
      const c = felag(); if (!c) return;
      const cur = ars(c), cy = new Date().getFullYear();
      b.disabled = true;
      const patch = a === 'ar'
        ? { last_year_inspected: (+cur.last_year_inspected === +b.dataset.y) ? 0 : +b.dataset.y }   // sama ár aftur → afhaka
        : { field_inspected_year: (+cur.field_inspected_year === cy) ? 0 : cy };
      // Kveikt → ArsWorkflow.markInVinnsla (266): sama og blái takkinn í Ársskoðun (uttekt-þrepið á borðinu líka).
      const skrif = (a === 'vinnsla' && patch.field_inspected_year && window.ArsWorkflow && ArsWorkflow.markInVinnsla) ? ArsWorkflow.markInVinnsla(c.id) : arsSkrifa(c, patch);
      Promise.resolve(skrif).then(() => { try { if (window.Bilstjori && Bilstjori.renderList) Bilstjori.renderList(); } catch (_) {} const box = document.getElementById('_bs-hopar'); if (box) box._h = null; teikna(); });
      return;
    }
    if (a === 'opna') { if (opnir.has(key)) opnir.delete(key); else opnir.add(key); teikna(); return; }
    if (a === 'oll') { hakaVidOll(null); return; }
    if (a === 'ok') {
      const units = document.getElementById('_bs-units'); const h = lesa(units).filter(x => x.key === key);
      if (h.length && h.every(x => x.yf)) { // afhaka: 219 víxlar is-on → óskoðað við smell á virkan takka
        (async () => { bid = true; teikna(); try { for (const t of h) { const p = bidaTeikningar(); t.btnYf.click(); await p; await sleep(40); } } finally { bid = false; teikna(); } })();
      } else hakaVidOll(key);
      return;
    }
    const units = document.getElementById('_bs-units'); const h = lesa(units).filter(x => x.key === key);
    const k = a.slice(0, -1), d = a.slice(-1);
    if (k === 'yfirfarid') {
      const t = d === '+' ? h.find(x => !x.yf && !x.vs && x.btnYf) || h.find(x => !x.yf && x.btnYf) : h.slice().reverse().find(x => x.yf && x.btnYf);
      if (t && t.btnYf) t.btnYf.click();
    } else if (k === 'verkstaedi') {
      const t = d === '+' ? h.find(x => !x.vs && !x.yf && x.btnVs) || h.find(x => !x.vs && x.btnVs) : h.slice().reverse().find(x => x.vs && x.btnVs);
      if (t && t.btnVs) t.btnVs.click();
    } else if (k === 'onytt') {
      const t = d === '+' ? h.find(x => !x.onytt && x.svc === 'yfirferd') || h.find(x => !x.onytt) : h.slice().reverse().find(x => x.onytt);
      if (t && t.btnOn) t.btnOn.click();
    } else {
      const v = k === 'nytt' ? 'nyitt' : 'hledsla';
      const t = d === '+' ? h.find(x => !x.onytt && x.svc === 'yfirferd') : h.slice().reverse().find(x => !x.onytt && x.svc === v);
      const btn = t && t.btnSvc(d === '+' ? v : 'yfirferd');
      if (btn) btn.click();
    }
    // svcSet + draw() í 219 eru samstillt — vaktin hér fyrir neðan teiknar hópana upp á nýtt
  }

  let t = null;
  function puls() { clearTimeout(t); t = setTimeout(() => { try { teikna(); } catch (e) { console.warn('[444]', e); } }, 30); }
  function start() {
    injectCss();
    const MO = window.__NativeMutationObserver || MutationObserver;
    new MO(ms => {
      for (const m of ms) {
        if (m.type !== 'childList') continue;
        const tgt = m.target;
        if (tgt.id === '_bs-units' || (tgt.closest && tgt.closest('._bs-sheet') && !tgt.closest('#_bs-hopar')) || Array.from(m.addedNodes).some(n => n.nodeType === 1 && (n.classList.contains('_bs-sheet') || n.querySelector && n.querySelector('#_bs-units')))) { puls(); return; }
      }
    }).observe(document.body, { childList: true, subtree: true });
    // is-on klasarnir breytast án childList (uact smellur → draw() skiptir þó um innerHTML; usvc líka) — attribute-vakt til öryggis
    new MO(() => puls()).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
    addEventListener('resize', puls);
    puls();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 1200));
  else setTimeout(start, 1200);
  console.log('[444] Bílstjóri: tækjahópar á spjaldtölvu');
})();
