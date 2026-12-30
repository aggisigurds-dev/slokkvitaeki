/* === ÁRSSKOÐUN ↔ ÞJÓNUSTUVERKSTÆÐI WORKFLOW SYNC v1 ===
 *
 * Tengir Ársskoðunar-aðgerðir við 4-þrepa stöðu-vélina sem ÞjónustuVerkstæði
 * (190) teiknar og Fyrirtæki í þjónustu (153) sýnir. Ein sameiginleg staða per
 * fyrirtæki lifir í AppSettings → arsskodun_customers[<id>] (cross-device):
 *   - field_inspected_year === curYear  → blátt „Í vinnslu" (á borðinu + listanum)
 *   - last_year_inspected  === curYear  → grænt „Lokið / Skoðað <ár>"
 *   - steps_<ár> = { uttekt, skyrsla, send, reikningur }  → 4 grænu þrepin á borðinu
 *
 * Þrjár tengingar (áður var ENGIN tenging úr Ársskoðun í borðið):
 *   1. Blái „💾 Vista / í Vinnslu" takkinn (patch 165)  → markInVinnsla
 *   2. Skýrsla vistuð (patch 168 _cirSaveReport)         → markReport
 *   3. Reikningur gerður (patch 165 finalizeVisit)       → markInvoice → auto „Lokið"
 *
 * GILDRA (sama og 190): AppSettings.save() DEEP-MERGES — að eyða lykli berst
 * EKKI á server. Því er ALLTAF sett á 0 (lesarar lesa `|| 0`), aldrei `delete`.
 */
(() => {
  const KEY = 'arsskodun_customers';
  const nuAr = () => new Date().getFullYear();   // fall, ekki fasti: flipi sem stendur opinn yfir áramót skrifaði annars áfram gamla árið (30.12.2026)
  // Árið sem verkið tilheyrir (24.12.2026): opin úttekt frá fyrra ári heldur sínu ári þótt skýrsla eða reikningur komi í janúar (476 verkAr).
  const verkAr = (coId) => { try { return (window.IVinnslu && IVinnslu.verkAr && IVinnslu.verkAr(coId)) || nuAr(); } catch (_) { return nuAr(); } };
  // NB: borðið (190) sýnir FIMM skref síðan 2026-07-22 — „farid" (Farið á
  // verkstað) er fremst. Það er viljandi EKKI hér: það er undanfari úttektar
  // sem 190 leiðir sjálft af `uttekt`, og má ekki blokka árs-lokun héðan.
  const STEP_KEYS = ['uttekt', 'skyrsla', 'send', 'reikningur'];

  function ready() { return !!(window.AppSettings && AppSettings.path && AppSettings.save); }

  // Deep-merge-safe write into arsskodun_customers[coId].
  //  stepPatch : { skyrsla:true, … } merged into steps_<ár>
  //  extra     : top-level fields (field_inspected_year / last_year_inspected …)
  // When all four steps are on, auto-completes the year (green „Lokið").
  //  arAf      : (valfrjálst) árið sem þrepin tilheyra; annars verkAr
  async function write(coId, stepPatch, extra, arAf) {
    if (!ready() || coId == null) return false;
    try {
      const map = AppSettings.path(KEY) || {};
      const cur = map[String(coId)] || {};
      // 21.09.2026 (úttekt): `e` byrjaði sem afrit af ALLRI færslunni úr skyndiminni
      // flipans (equipment, nótur, …) og fór þannig upp — gamalt skyndiminni skrifaði
      // yfir breytingar annarra véla á sama fyrirtæki. Nú fara aðeins reitirnir sem
      // þetta fall á (extra + steps_<ár> + lokunarreitirnir); þjónninn djúp-sameinar.
      const e = Object.assign({}, extra || {});
      const arid = +arAf || verkAr(coId), STEPS_KEY = 'steps_' + arid;
      if (stepPatch) {
        const s = Object.assign({}, cur[STEPS_KEY] || {}, stepPatch);
        e[STEPS_KEY] = Object.assign({}, stepPatch);   // aðeins breyttu þrepin; `s` er bara fyrir „öll 4"-prófið
        if (STEP_KEYS.every(k => !!s[k])) {          // öll 4 þrep græn → Lokið
          // Fyrra ári lokað eftir áramót: verk sem er hafið á NÝJA árinu heldur sinni stöðu.
          if (!(+cur.last_year_inspected > arid)) e.last_year_inspected = arid;
          if (!(+cur.field_inspected_year > arid)) e.field_inspected_year = 0;
        }
      }
      // AÐEINS þetta fyrirtæki. Að senda alla vörpuna (808 fyrirtæki) skrifaði
      // stöðu allra hinna aftur í það sem ÞESSI flipi las síðast.
      // 21.09.2026 (úttekt): hér stóð `return true` skilyrðislaust — kallarinn fékk
      // „tókst" þótt AppSettings.save skilaði false. Nú skilar fallið raunniðurstöðunni.
      const ok = await AppSettings.save({ [KEY]: { [String(coId)]: e } });
      return ok === true;
    } catch (err) { console.warn('[ars-workflow] write failed', err); return false; }
  }

  // Þrep 1 — blár „Vista / í Vinnslu": birtist á borðinu + blátt á listanum.
  // Úttektin er búin (kom af heimsókn); skýrsla/reikningur er það sem eftir er.
  // 21.09.2026 (úttekt, verkefnastjóri): ÓBREYTT með vilja. Þetta er MEÐVITAÐUR smellur á bláa „Vista / í Vinnslu" —
  // t.d. önnur úttekt ársins á félagi sem var þegar „Lokið" — og á því að mega enduropna árið. Vörnin gegn
  // enduropnun á aðeins við SJÁLFVIRKU leiðirnar (markInvoice, 166 markWorkflowSent), ekki þennan takka.
  function markInVinnsla(coId) {
    return write(coId, { uttekt: true }, { field_inspected_year: verkAr(coId), last_year_inspected: 0 });
  }

  // Þrep 2 — skýrsla vistuð: „Skýrsla tilbúin" + „Skýrsla send" græn. Heldur
  // kortinu í vinnslu (nema það sé þegar fullklárað — þá ekki draga það til baka).
  function markReport(coId) {
    if (!ready() || coId == null) return Promise.resolve(false);
    const cur = (AppSettings.path(KEY) || {})[String(coId)] || {};
    // Þvinga í tölu — eldri raðir geyma árið sem STRENG ("2026") og
    // "2026" === 2026 er ósatt. Allir aðrir lesarar í appinu nota `+`. Án þess
    // endur-stimplaði markReport `field_inspected_year` í sífellu og fyrirtækið
    // sat fast í bláu „Í vinnslu / Tekið út — skjöl eftir" þótt skýrslan væri
    // komin og græn alls staðar annars staðar.
    const extra = +cur.last_year_inspected === nuAr() ? {} : { field_inspected_year: verkAr(coId) };
    return write(coId, { skyrsla: true, send: true }, extra);
  }

  // Þrep 3 — reikningur gerður: „Reikningur sendur" grænt. Þegar öll 4 eru græn
  // (skýrsla var vistuð fyrst) færist kortið sjálfkrafa í „Lokið".
  function markInvoice(coId) {
    // field_inspected_year=curYear heldur kortinu sýnilegu á borðinu ef skýrsla
    // er óunnin (reikningur búinn en vantar skýrslu); write() núllar það sjálft
    // þegar öll 4 þrepin eru græn → „Lokið".
    // 21.09.2026 (úttekt): var skilyrðislaust — reikningur á fyrirtæki sem var þegar
    // „Lokið" á árinu (t.d. lokað handvirkt) gerði það aftur blátt. Sama vörn og markReport.
    if (!ready() || coId == null) return Promise.resolve(false);
    const cur = (AppSettings.path(KEY) || {})[String(coId)] || {};
    const extra = +cur.last_year_inspected === nuAr() ? {} : { field_inspected_year: verkAr(coId) };
    return write(coId, { uttekt: true, reikningur: true }, extra);
  }

  window.ArsWorkflow = { markInVinnsla, markReport, markInvoice, get curYear() { return nuAr(); }, verkAr, _write: write };
  console.log('[ars-workflow] installed');
})();
/* === END ÁRSSKOÐUN WORKFLOW SYNC === */
