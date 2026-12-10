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
  const DRAWER = '#_mnav_drawer, #_mobnav_drawer, .mobile-nav-drawer';
  document.addEventListener('click', e => {
    if (!(document.body && document.body.classList.contains('mobile-nav-open'))) return;
    const t = e.target && e.target.closest ? e.target.closest('a, button, [role="button"], [data-view], [data-go]') : null;
    if (!t) return;                                              // t.d. smellur á leitarreit (<input>) → ekkert gert
    if (!t.closest(DRAWER)) return;                              // aðeins liðir INNI í skúffunni
    if (t.id === '_mnav_btn' || t.closest('#_mnav_btn')) return; // hamborgarinn sjálfur (opnar/lokar)
    if (t.closest('input, textarea, [contenteditable]')) return;
    // Loka EFTIR að aðgerð liðarins hefur keyrt (App.switchView o.fl.). Vörnin hér að neðan hindrar tvílokun.
    setTimeout(() => {
      if (document.body && document.body.classList.contains('mobile-nav-open')) {
        const m = document.getElementById('_mnav_btn');
        if (m) m.click();
      }
    }, 20);
  }, false);
})();
