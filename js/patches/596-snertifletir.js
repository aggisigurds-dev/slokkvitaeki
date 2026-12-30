/* 596 — SNERTIFLETIR (28.12.2026)
 *
 * Agnar 28.12.2026 um ferlið frá Sölu til afhendingar: „Fardu vel yfir utliti, skyrleika, ad se audvelt … er alltaf ad
 * lenda i einhverju veseni þegar þarf ad breyta einhverju“. Mælt sama dag í símastærð (375 px): − og + í körfunni voru
 * 13 × 29 px, ✕ á línu 7 × 29, afsláttarreitur 26 × 14, hakið við byrjunargjald 13 × 13; takkar í Sókn 26–30 px. Lágmarkið fyrir fingur er 44 px.
 *
 * Þessi skrá er AÐEINS CSS og gildir aðeins á snertiskjá eða þröngum skjá: borðtölva með mús er ósnert, þar er karfan
 * þétt af ásettu ráði. Í síma brotnar hver körfulína í tvær hæðir (heiti og verð efst; magn, upphæð og ✕ neðst) svo
 * stóru takkarnir rúmist án þess að heitið klemmist. Engin virkni breytist og engu er bætt í DOM-ið nema <style>.
 * Appið er teiknað í 0,8 zoom (mælt 28.12.2026), svo 54 px í reglu verða 43 px á skjánum; þess vegna 54 en ekki 44.
 * Verkstæðismiðarnir (390, 24 px takkar) og verkspjaldið (430, skugga-DOM) eru EKKI hér: ekkert verk var í vinnslu
 * þegar þetta var skrifað, svo breytingin þar varð ekki mæld og var því ekki gerð.
 */
(() => {
  'use strict';
  if (document.getElementById('_snerti-css')) return;
  const K = 'body .pos-cart #pos-lines ';
  const L = K.trim() + ' > div:has(> .pos-line-del)';
  const S = 'body #_pkc-dialog ';
  const regl = [
    // ── Karfan í Sölu ──
    // Innsláttarreitirnir bera fasta stærð í línunni sjálfri (pos.js); hún les þessar breytur, sjálfgildin eru óbreytt.
    'body .pos-cart{--sn-mw:60px;--sn-mh:54px;--sn-mf:18px;--sn-vw:84px;--sn-aw:60px;--sn-vh:44px;--sn-vf:16px;--sn-vl:42px}',
    L + '{flex-wrap:wrap!important;row-gap:8px!important}',
    L + ' > div:first-child{flex:1 1 100%!important;min-width:0!important}',
    // Vistuð útlitsbreyting (_pe-overrides) festir magnhópinn á FYRSTU línunni í 70 px með þremur auðkennum; hér þarf því fjögur.
    'html body #view-sala#view-sala#view-sala #pos-lines > div:has(> .pos-line-del) > div:has(> .pos-qty-dn){width:auto!important;min-width:0!important;max-width:none!important;flex:0 0 auto!important}',
    L + ' > .pos-line-tot{margin-left:auto!important;font-size:15px!important}',
    K + 'button.pos-qty-dn,' + K + 'button.pos-qty-up{width:54px!important;min-width:54px!important;flex:0 0 54px!important;height:54px!important;font-size:24px!important}',
    K + 'button.pos-line-del{width:54px!important;height:54px!important;font-size:26px!important;flex:0 0 54px!important}',
    'body #view-sala .pos-cart #pos-discount{width:60px!important;min-height:44px!important;font-size:16px!important}',
    'body #view-sala .pos-cart #pos-discount-kr{width:96px!important;min-height:44px!important;font-size:16px!important}',
    'body .pos-cart #_bg-toggle-wrap{min-height:54px!important}',
    'body .pos-cart #_bg-toggle{width:26px!important;height:26px!important}',
    'body .pos-cart #pos-checkout,body .pos-cart .pos-checkout{min-height:56px!important}',
    // ── Sókn (afhendingarglugginn) ──
    S + 'button,' + S + 'select{min-height:54px!important}',
    '#_pkc-dialog:not(#_s1):not(#_s2):not(#_s3):not(#_s4) button._pkc-thj{height:54px!important;min-height:54px!important;font-size:14px!important}',
    S + 'input[type="text"],' + S + 'input[type="number"],' + S + 'input[type="tel"],' + S + 'input[type="email"],' + S + 'input:not([type]){min-height:46px!important;font-size:16px!important}',
    S + 'input[type="checkbox"]{width:28px!important;height:28px!important}',
    // Nafn | kennitala voru hlið við hlið: kennitölureiturinn var 31 px á breidd í síma (mælt), ein tala sást.
    S + 'div[style*="grid-template-columns:1fr 1fr"]{grid-template-columns:1fr!important}'
  ];
  const st = document.createElement('style');
  st.id = '_snerti-css';
  st.textContent = '@media (pointer: coarse), (max-width: 760px) {\n' + regl.join('\n') + '\n}';
  document.head.appendChild(st);
})();
