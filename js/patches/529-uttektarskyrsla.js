/* === ÚTTEKTARSKÝRSLA (529) — 01.12.2026 ===
   Agnar sá ekki ritilinn á Tilboð & samningar. Hann býr í Kjarna
   (/kjarni/officecraft/skyrslur). Þessi takki opnar hann þaðan.
   Ritillinn er ekki bundinn við fyrirtæki: dragðu inn PDF, breyttu textanum, sæktu skjalið.
*/
(() => {
  if (window.UttektarSkyrsla) return;
  const URL = "https://slokkvitaeki.vercel.app/kjarni/officecraft/skyrslur";
  function opna() {
    window.open(URL, "_blank", "noopener");
  }
  let n = 0;
  function skra() {
    const T = window.TilbodHub;
    if (!T || !T.skra) {
      if (n++ < 40) setTimeout(skra, 300);
      return;
    }
    T.skra("uttektarskyrsla", {
      label: "Úttektarskýrsla",
      stutt: "Úttekt",
      plata: "malmur",
      flokkur: "slokkvitaeki",
      takki: "Úttektarskýrsla",
      titill: "Dragðu inn PDF-skýrslu, breyttu textanum og sæktu skjalið. Ekki tengt fyrirtæki.",
      opna: opna,
      html: () => "",
      undir: () => "",
    });
  }
  skra();
  window.UttektarSkyrsla = { opna, url: URL };
})();
