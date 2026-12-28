/* 587-simi-fleira.js — 24.12.2026
 * „Fleira" í símanum: langur haus (aukatakkar, síuraðir, lykiltölur) fellur saman svo fyrsta lína listans sjáist.
 * Mælt í 412 × 915 áður: fyrsta línan stóð 957–2.075 px neðar en efsta brúnin á fimm síðum.
 *
 *   SimiFleira.rot('birgdir')            → eigindi á ílátið:  <div class="…" ${SimiFleira.rot('birgdir')}>
 *   SimiFleira.takki('birgdir')          → takkinn „Fleira" (texti og viðbót valfrjáls)
 *   class="fl-falid"                     → það sem felst í símanum á meðan lokað er
 *
 * Aðeins @media (max-width:760px). Á spjaldtölvu, tölvu og í 980 px símasýn sést allt og takkinn er falinn.
 * Opið/lokað er Vidmot `fleira.<lykill>` per tækjaflokk (þjónninn geymir), skrifað aðeins við raunverulegan smell.
 * Það sem er virkt (valin sía, opinn flipi) á ALDREI að bera fl-falid; sá sem teiknar sér um það.
 */
(() => {
  if (window.SimiFleira) return;
  const VM = 'fleira.';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const OR = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  function opid(k) {
    try { return !!(window.Vidmot && Vidmot.lesaTaeki(VM + k, false) === true); } catch (_) { return false; }
  }
  function rot(k) { return 'data-fl-rot="' + esc(k) + '" data-fl="' + (opid(k) ? '1' : '0') + '"'; }
  function takki(k, texti, undir, klasi) {
    return '<button type="button" class="fl-takki' + (klasi ? ' ' + esc(klasi) : '') + '" data-fleira="' + esc(k) + '" aria-expanded="' + opid(k) + '">' +
      '<span class="fl-t">' + esc(texti || 'Fleira') + '</span>' + (undir ? '<span class="fl-u">' + esc(undir) + '</span>' : '') + OR + '</button>';
  }
  // Ástandið sett á þau ílát sem eru á skjánum; engin endurteikning, takkinn sjálfur hreyfist ekki.
  // `faldarAdeins`: val sem berst frá öðru tæki má ekki láta opna síðu hoppa; það tekur gildi við næstu teikningu eða opnun.
  function stilla(k, faldarAdeins) {
    const o = opid(k);
    document.querySelectorAll('[data-fl-rot="' + k + '"]').forEach(r => {
      if (faldarAdeins && r.getClientRects().length) return;
      r.setAttribute('data-fl', o ? '1' : '0');
      r.querySelectorAll('[data-fleira="' + k + '"]').forEach(b => b.setAttribute('aria-expanded', String(o)));
    });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-fleira]');
    if (!b || !window.Vidmot) return;
    const k = b.dataset.fleira;
    Vidmot.setjaTaeki(VM + k, !opid(k));   // sendir vidmot-breytt → stilla
  });
  document.addEventListener('vidmot-breytt', e => {
    const m = /^fleira\.([\w-]+)@/.exec(String(e.detail && e.detail.lykill || ''));
    if (m) stilla(m[1], !e.detail.heima);
  });

  const F = ':not(#_p587a):not(#_p587b):not(#_p587c):not(#_p587d):not(#_p587e):not(#_p587f)';
  const css = [
    '.fl-takki' + F + '{display:none!important}',
    '@media (max-width:760px){',
    'html body [data-fl="0"] .fl-falid' + F + '{display:none!important}',
    'html body .fl-takki' + F + '{display:inline-flex!important;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;' +
      'min-height:44px!important;height:44px!important;width:auto;min-width:0;margin:0!important;padding:0 14px!important;border-radius:9px!important;cursor:pointer;' +
      'background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)!important;border:1px solid rgba(20,24,34,.2)!important;' +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14)!important;color:#1f2530!important;-webkit-text-fill-color:#1f2530!important;' +
      'font:700 14px/1.2 "IBM Plex Sans",system-ui,-apple-system,sans-serif!important;text-shadow:none!important;white-space:nowrap}',
    'html body .fl-takki .fl-u' + F + '{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;text-align:left;font-weight:500;font-size:13px;color:#3a4250!important;-webkit-text-fill-color:#3a4250!important}',
    'html body .fl-takki svg' + F + '{flex:none;transition:transform .15s}',
    'html body .fl-takki[aria-expanded="true"] svg' + F + '{transform:rotate(180deg)}',
    '}',
    '@media (prefers-reduced-motion:reduce){.fl-takki svg' + F + '{transition:none}}'
  ].join('\n');
  const st = document.createElement('style');
  st.id = '_s587-fleira';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  window.SimiFleira = { opid, rot, takki, stilla };
})();
