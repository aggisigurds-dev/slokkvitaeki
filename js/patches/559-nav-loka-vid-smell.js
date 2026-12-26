/* === 559 — HLIÐARSTIKAN LOKAST VIÐ SMELL Á ATRIÐI (10.12.2026) =================
 *
 * Agnar 10.12.2026: „geturðu breytt því að þegar maður ýtir á eitthvað á sidebanner, then the
 * sidebanner closes." Valmyndarskúffan á síma (#_mnav_drawer, body.mobile-nav-open) sat áfram
 * opin YFIR síðunni þegar smellt var á flettilið (Bílstjóri, Öpp, Teikningar …) — notandinn þurfti
 * að loka henni handvirkt. Nú lokast hún sjálf þegar smellt er á lið inni í henni.
 *
 * Lokað með HNAPPI appsins (#_mnav_btn.click()) — sama örugga leið og leitin (56) notar, svo innri
 * staða skeljarinnar haldist rétt (ekki klasinn tekinn af í laumi). Vörn gegn tvílokun: lokað AÐEINS
 * ef skúffan er enn opin þegar tifið keyrir. Leitarniðurstöður (56) loka henni sjálfar → þá er klasinn
 * þegar farinn og þetta gerir ekkert (annars myndi annar smellur á hnappinn opna hana aftur).
 * Leitarreiturinn (<input>) er ekki í valinu og hamborgarinn sjálfur er undanskilinn.
 */
(() => {
  'use strict';
  if (window.__navLokaVidSmell) return;
  window.__navLokaVidSmell = true;
  const DRAWER = '#_mnav_drawer, #_mobnav_drawer, .mobile-nav-drawer, header.topbar';
  function lokaSkuffu() {
    if (!(document.body && document.body.classList.contains('mobile-nav-open'))) return;
    const m = document.getElementById('_mnav_btn');
    if (m) m.click();
    else document.body.classList.remove('mobile-nav-open');
  }
  // Laga útlit opinnar hliðarstiku á síma:
  // 1) .brand víkur fyrir #_mnav_btn (✕) efst til vinstri svo hann liggi ekki ofan á lógóinu
  // 2) #_simi-dock hverfur á meðan skúffan er opin svo 🔔 og nafn neðst sjáist
  if (!document.getElementById('_mnav-559-css')) {
    const st = document.createElement('style');
    st.id = '_mnav-559-css';
    st.textContent =
      'html body.mobile-nav-open header.topbar .brand{padding-left:56px!important;min-height:60px!important;box-sizing:border-box!important}' +
      'html body.mobile-nav-open #_simi-dock,html body.mobile-nav-open #_simi-dock *{display:none!important;visibility:hidden!important;pointer-events:none!important;height:0!important}' +
      'html body.mobile-nav-open header.topbar{padding-bottom:24px!important;z-index:2147483640!important}';
    (document.head || document.documentElement).appendChild(st);
  }
  document.addEventListener('click', e => {
    if (!(document.body && document.body.classList.contains('mobile-nav-open'))) return;
    const raw = e.target;
    if (raw && (raw.id === '_mnav_btn' || (raw.closest && raw.closest('#_mnav_btn')))) return;
    // „Sjá meira“ (391) opnar fleiri línur í sömu skúffu, hún er ekki síða: skúffan helst opin (25.12.2026). Þarf að standa HÉR:
    // stikan sjálf fellur ekki undir DRAWER-valið, svo reglan á eftir lokaði henni áður en nokkuð annað var skoðað.
    if (raw && raw.closest && raw.closest('.sbm-meira-tgl')) return;
    // Smellur á bakgrunn (#_mnav_bd) eða utan skúffunnar lokar strax
    if (raw && (raw.id === '_mnav_bd' || (raw.closest && !raw.closest(DRAWER)))) {
      lokaSkuffu();
      return;
    }
    const t = raw && raw.closest ? raw.closest('a, button, [role="button"], [data-view], [data-go]') : null;
    if (!t) return;                                              // t.d. smellur á leitarreit (<input>) → ekkert gert
    if (!t.closest(DRAWER)) return;                              // aðeins liðir INNI í skúffunni
    if (t.closest('input, textarea, [contenteditable]')) return;
    // Loka EFTIR að aðgerð liðarins hefur keyrt (App.switchView o.fl.). Vörnin hér að neðan hindrar tvílokun.
    setTimeout(lokaSkuffu, 20);
  }, false);
  // 25.12.2026: skúffan sat áfram opin yfir síðunni eftir val á Hreyfingarlista, Kröfu yfirliti, Ársskoðun, Drögum, Leiðsögn, Tilboðum
  // og Öppum (7 af 10 liðum, mælt í síma). Þær síður stöðva smellinn (stopPropagation), svo hann náði aldrei hingað upp. Á niðurleiðinni
  // (capture) sést hann alltaf. Lokað er EFTIR að liðurinn hefur keyrt; sé skúffan þegar lokuð gerist ekkert.
  document.addEventListener('click', e => {
    if (!(document.body && document.body.classList.contains('mobile-nav-open'))) return;
    if (e.target && e.target.closest && e.target.closest('.topbar .vnav-btn')) setTimeout(lokaSkuffu, 20);
  }, true);
  // Ef eitthvað er lagað / breytt (t.d. í select) eða vistað lokast hliðarstikan líka
  document.addEventListener('change', e => {
    if (!(document.body && document.body.classList.contains('mobile-nav-open'))) return;
    const t = e.target;
    if (t && t.closest && t.closest(DRAWER) && t.tagName === 'SELECT') setTimeout(lokaSkuffu, 40);
  }, false);
})();
