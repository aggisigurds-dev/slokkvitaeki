/* 603 — VÖRULÍNAN (30.12.2026)
 * Agnar: „Geturðu reynt að samræma útliti og uppsetningu og notað við söluborðs fyrirmyndina á hinum stöðunum sem er verið að breyta".
 * Ein lína fyrir alla staði þar sem vörulínum er breytt: litrönd, nafn, verð á stk · afsláttur %, − magn +, samtala, ✕.
 * Fyrirmyndin er karfan í pos.js (buildLinesHTML). Notendur: 121 (Sókn), 142 (Breyta), 430 (Verkspjald).
 * Hér er AÐEINS útlit: enginn útreikningur og engin vistun. − og + skrifa í magnreitinn og senda 'input', svo hlustari hvers glugga ræður.
 */
(() => {
  'use strict';
  if (window.VoruLina) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MONO = '\'Space Mono\',ui-monospace,monospace';

  const CSS = `
.vl-haus{display:flex;align-items:center;gap:10px;padding:1px 36px 5px 14px;font-size:10px;font-weight:700;letter-spacing:.04em;color:#475569;text-transform:uppercase}
.vl-haus>:first-child{flex:1;min-width:0}.vl-haus>:nth-child(2){width:94px;text-align:center;flex:none}.vl-haus>:last-child{width:84px;text-align:right;flex:none}
.vl{--vl-b:28px;--vl-mw:36px;--vl-mh:28px;--vl-mf:13px;--vl-vw:62px;--vl-aw:44px;--vl-vh:22px;--vl-vf:12px;position:relative;display:flex;align-items:center;gap:10px;box-sizing:border-box;
background:#f8fafc;border:1px solid #e9eef3;border-left:4px solid var(--vl-c,#475569);border-radius:10px;padding:7px 36px 7px 10px;margin-bottom:6px;box-shadow:0 1px 2px rgba(16,24,40,.05)}
.vl.dauf{opacity:.55}
.vl input::-webkit-inner-spin-button,.vl-par input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.vl-m{flex:1;min-width:0}
.vl-heiti,.vl-nafn{font-family:"IBM Plex Sans",system-ui,sans-serif}.vl-heiti{font-size:13px;font-weight:700;line-height:1.25;color:#0f172a;overflow-wrap:break-word}
.vl-undir{display:flex;flex-wrap:wrap;align-items:center;gap:2px 5px;margin-top:3px;font-family:${MONO};font-size:12px;color:#475569}
.vl-par{display:inline-flex;align-items:center;gap:3px;white-space:nowrap}
.vl-stk{display:flex;align-items:center;flex:none;width:94px;box-sizing:border-box;background:#fff;border:1px solid #dbe2ea;border-radius:8px;overflow:hidden}
.vl-magnt{flex:none;width:94px;text-align:center;font-family:${MONO};font-size:13px;font-weight:800;color:#0f172a}
.vl-tot{flex:none;width:84px;text-align:right;white-space:nowrap;font-family:${MONO};font-size:13px;font-weight:800;color:#0f172a;font-variant-numeric:tabular-nums}
.vl-tot.afsl{color:#b45309}
.vl input.virk{--vl-r:#b42318;--vl-ab:#f59e0b;--vl-bg:#fff7ed}
.vl input:focus-visible,.vl button:focus-visible{outline:2px solid #141822!important;outline-offset:-1px}
.vl.les{--vl-aw:38px;padding-right:10px}.vl.les .vl-magnt{width:34px}
.vl-haus.les{padding-right:10px}.vl-haus.les>:nth-child(2){width:34px}
.vl.tvo{flex-wrap:wrap;gap:6px 10px;padding-right:10px}.vl.tvo .vl-m{flex:1 1 100%}.vl.tvo .vl-tot{margin-left:auto;width:auto}
@media (pointer:coarse),(max-width:760px){
.vl{--vl-b:46px;--vl-mw:52px;--vl-mh:46px;--vl-mf:17px;--vl-vw:84px;--vl-aw:62px;--vl-vh:44px;--vl-vf:16px}
.vl:not(.les){flex-wrap:wrap;gap:8px 10px;padding-right:10px}
.vl:not(.les) .vl-m{flex:1 1 100%}.vl:not(.les) .vl-heiti{padding-right:42px;font-size:15px}
.vl-stk{width:146px}.vl:not(.les) .vl-tot{margin-left:auto;width:auto;font-size:16px}
.vl.les{--vl-aw:50px}.vl-haus:not(.les){display:none}}`;

  // Almennar innsláttarreglur (115/245/250/424/596) keppa um reitina með !important; aðeins inline !important stendur þær allar af sér (sjá pos.js).
  const REITUR = 'all:revert;box-sizing:border-box!important;appearance:textfield!important;-webkit-appearance:none!important;-moz-appearance:textfield!important;min-height:0!important;margin:0!important;' +
    'box-shadow:none!important;font-variant-numeric:tabular-nums!important;';
  const breidd = v => 'width:var(' + v + ')!important;min-width:var(' + v + ')!important;max-width:var(' + v + ')!important;';
  const STILL = {
    verd: REITUR + breidd('--vl-vw') + 'height:var(--vl-vh)!important;padding:0 2px!important;border:0!important;border-bottom:1px dotted #64748b!important;border-radius:0!important;background:transparent!important;' +
      'font:400 var(--vl-vf)/1 ' + MONO + '!important;color:#334155!important;text-align:right!important;',
    afsl: REITUR + breidd('--vl-aw') + 'height:var(--vl-vh)!important;padding:0 2px!important;border:1px solid var(--vl-ab,#cbd5e1)!important;border-radius:5px!important;background:var(--vl-bg,#fff)!important;' +
      'font:700 var(--vl-vf)/1 ' + MONO + '!important;color:var(--vl-r,#475569)!important;text-align:center!important;',
    magn: REITUR + breidd('--vl-mw') + 'height:var(--vl-mh)!important;max-height:var(--vl-mh)!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;' +
      'font:800 var(--vl-mf)/1 ' + MONO + '!important;color:#0f172a!important;text-align:center!important;',
    heiti: REITUR + 'width:100%!important;height:var(--vl-vh)!important;padding:0 2px!important;border:0!important;border-bottom:1px dotted #94a3b8!important;border-radius:0!important;background:transparent!important;' +
      'font:700 max(13px,var(--vl-vf))/1.2 "IBM Plex Sans",system-ui,sans-serif!important;color:#0f172a!important;text-align:left!important;'
  };
  const TAKKI = 'all:revert;box-sizing:border-box!important;flex:none!important;width:var(--vl-b)!important;min-width:0!important;height:var(--vl-mh)!important;min-height:0!important;margin:0!important;padding:0!important;' +
    'border:0!important;border-radius:0!important;background:#fff!important;box-shadow:none!important;color:#334155!important;font:800 16px/1 system-ui!important;cursor:pointer!important;';
  const EYDA = 'all:revert;box-sizing:border-box!important;position:absolute!important;top:0!important;right:0!important;width:var(--vl-e,30px)!important;height:var(--vl-e,30px)!important;min-width:0!important;min-height:0!important;' +
    'margin:0!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;color:#64748b!important;font:400 18px/1 system-ui!important;cursor:pointer!important;';

  // teg: verd | afsl | magn | heiti. attrs er tilbúinn HTML-strengur (data-lyklar, type, min …) frá glugganum.
  const reitur = (teg, gildi, attrs, klasi) => '<input ' + (attrs || '') + ' class="' + (klasi || '') + (teg === 'afsl' && +gildi > 0 ? ' virk' : '') + (teg === 'magn' ? ' vl-magn' : '') +
    '" value="' + esc(gildi) + '" style="' + esc(STILL[teg]) + '">';
  // Prósentureitur með sínu %-merki; þau brotna aldrei hvort frá öðru.
  const pct = (gildi, attrs, klasi) => '<span class="vl-par">' + reitur('afsl', gildi, attrs, klasi) + '<span>%</span></span>';
  const stillir = (gildi, attrs, klasi, laest) => {
    const t = (k, m, a) => '<button type="button" class="' + k + '" aria-label="' + a + '"' + (laest ? ' disabled' : '') + ' style="' + TAKKI + '">' + m + '</button>';
    return '<div class="vl-stk">' + t('vl-dn', '−', 'Einum færra') + reitur('magn', gildi, attrs, klasi) + t('vl-up', '+', 'Einum fleira') + '</div>';
  };
  const litur = d => (window.POS && POS.linuLitur ? POS.linuLitur(d) : '#475569');
  const heiti = (d, q) => (window.POS && POS.linuHeiti ? POS.linuHeiti(d, q) : String(d || '')).replace(/ × (?=\d+$)/, '\u00a0×\u00a0');   // „× 1" stendur aldrei eitt í línu

  // o: { desc, magn, heitiHtml?, undir, stillir?, tot, totKlasi?, eyda?: {attrs, klasi, nafn}, attrs?, klasi? }
  const lina = o => '<div class="vl' + (o.klasi ? ' ' + o.klasi : '') + '" ' + (o.attrs || '') + ' style="--vl-c:' + litur(o.desc) + '">' +
    '<div class="vl-m"><div class="vl-heiti">' + (o.heitiHtml != null ? o.heitiHtml : '<span class="vl-nafn">' + esc(heiti(o.desc, o.magn)) + '</span>') + '</div>' +
      (o.undir ? '<div class="vl-undir">' + o.undir + '</div>' : '') + '</div>' +
    (o.stillir || '<div class="vl-magnt">' + esc(o.magn) + '</div>') +
    '<div class="vl-tot' + (o.totKlasi ? ' ' + o.totKlasi : '') + '">' + o.tot + '</div>' +
    (o.eyda ? '<button type="button" class="vl-eyda ' + (o.eyda.klasi || '') + '" ' + (o.eyda.attrs || '') + ' title="Taka línuna út" aria-label="Taka ' + esc(o.eyda.nafn || 'línuna') + ' út" style="' + EYDA + '">×</button>' : '') + '</div>';
  const haus = klasi => '<div class="vl-haus' + (klasi ? ' ' + klasi : '') + '" aria-hidden="true"><div>Einingarv. m/vsk · afsl%</div><div>' + (klasi === 'les' ? 'Fj.' : 'Fjöldi') + '</div><div>Samtals</div></div>';

  const st = document.createElement('style');
  st.id = '_vorulina-css'; st.textContent = CSS + '\n@media (pointer:coarse),(max-width:760px){.vl{--vl-e:46px}}';
  document.head.appendChild(st);

  // Næsta magn við − / +: aldrei undir 1 (línu er eytt með ✕, ekki með því að telja niður).
  const naesta = (v, d) => { const n = parseFloat(v) || 0; return d < 0 && n && n <= 1 ? n : Math.max(1, Math.round((n + d) * 100) / 100); };   // − hækkar aldrei magn undir 1
  document.addEventListener('click', e => {
    const t = (e.composedPath && e.composedPath()[0]) || e.target;   // Verkspjaldið er í shadow DOM; þar er e.target hýsillinn
    const b = t && t.closest && t.closest('.vl-dn,.vl-up'); if (!b) return;
    const i = b.parentElement.querySelector('.vl-magn'); if (!i || i.disabled) return;
    const n = naesta(i.value, b.classList.contains('vl-up') ? 1 : -1);
    if (String(n) === i.value) return;
    i.value = n; i.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);

  window.VoruLina = { css: st.textContent, reitur, pct, stillir, lina, haus, heiti, litur, naesta };
})();
