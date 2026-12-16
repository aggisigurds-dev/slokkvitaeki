/* === AFSLATTARKASSI v1 ===
 *
 * Steypir ÞREMUR aðskildum afsláttar-kössum á fyrirtækjaprófílnum í EINN kassa:
 *
 *   ._ahop-section  🏷️ Afsláttarhópur      (patch 296)
 *   ._cad-section   🎯 Sjálfvirkur afsláttur (patch 255)
 *   ._cpr-section   💰 Tilboðsverð          (patch 113)
 *
 * Þeir stóðu hver í sínum ramma, hver með sinn haus, og sögðu hvergi hvernig
 * þeir vinna saman — þótt þeir séu í raun ÞREP Í SAMA STIGA:
 *
 *     Tilboðsverð  ›  Afsláttarhópur  ›  Sjálfvirkur afsláttur
 *     (fast verð)     (% per flokki)     (% af öllu)
 *
 * Hér er sá stigi gerður sýnilegur: einn haus, þrjú þrep, og virku þrepin
 * merkt svo það sjáist í einni sýn hvað ræður verðinu hjá þessum kúnna.
 *
 * ── Hvernig (mikilvægt ef þetta þarf viðhald) ──────────────────────────────
 * Kassarnir eru EKKI endurskrifaðir. Þessi patch FÆRIR lifandi DOM-hnútana
 * (`appendChild` á sama hnút) inn í sameiginlega umgjörð og strípar af þeim
 * þeirra eigin ramma/bakgrunn. Þar með halda allir atburðahlustarar,
 * vistunar-rökfræðin og endur-teikningar patchanna þriggja sér ÓBREYTT —
 * hver þeirra á áfram sín gögn og sína vistun. Ekkert er afritað hingað.
 *
 * Þeir þrír leita allir að sér með `main.querySelector('._xxx-section')` áður
 * en þeir sprauta sér inn; það finnur þá áfram inni í umgjörðinni, svo þeir
 * tvöfaldast ekki. Þeir leita líka hver að öðrum til að raða sér — það heldur
 * líka, því þeir enda allir inni í sama foreldri.
 *
 * Samantektin í hausnum er LESIN ÚR KÖSSUNUM SJÁLFUM (select-gildi, %-reitur,
 * fjöldamerki), aldrei úr sjálfstæðri fyrirspurn. Ein staðreynd á einn stað —
 * annars gæti hausinn sagt annað en reiturinn fyrir neðan hann.
 */
(() => {
  if (window.__afslKassiInstalled) return;
  window.__afslKassiInstalled = true;

  const BOX = '_afsl-box';
  const SECTIONS = ['._ahop-section', '._cad-section', '._cpr-section'];

  // ── Stílar (media query þarf alvöru stílblað, ekki inline) ────────────────
  function ensureCss() {
    if (document.getElementById('_afsl-css')) return;
    const s = document.createElement('style');
    s.id = '_afsl-css';
    s.textContent = `
      .${BOX}{margin:14px 0 10px;border:1px solid var(--brd);border-radius:14px;background:var(--surface);box-shadow:0 1px 3px rgba(0,0,0,.05);overflow:hidden}
      .${BOX} ._afsl-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 15px;border-bottom:1px solid var(--brd);background:var(--surface2)}
      .${BOX} ._afsl-title{display:inline-flex;align-items:center;gap:7px;font-size:13.5px;font-weight:800;color:var(--ink1)}
      .${BOX} ._afsl-ladder{display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;margin-left:auto}
      .${BOX} ._afsl-step{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:99px;font-size:10.5px;font-weight:700;border:1px solid var(--brd);background:var(--surface);color:var(--ink4)}
      .${BOX} ._afsl-step._on{border-color:#16a34a;background:#f0fdf4;color:#166534}
      .${BOX} ._afsl-arrow{font-size:10px;color:var(--ink4)}
      .${BOX} ._afsl-grid{display:grid;grid-template-columns:1fr 1fr;gap:0}
      .${BOX} ._afsl-grid > *{padding:12px 15px;min-width:0}
      .${BOX} ._afsl-grid > *:first-child{border-right:1px solid var(--brd)}
      .${BOX} ._afsl-wide{padding:12px 15px;border-top:1px solid var(--brd)}
      /* Báðir efri reitirnir fá sama takt: heiti + skýring á línu 1, stýringar
         hægri-jafnaðar á línu 2. Annars brýtur annar dálkurinn í tvær línur og
         hinn ekki — sem lítur út eins og mistök fremur en hönnun. Uppbyggingin
         er sú sama í 296 og 255: <div><span heiti><span skýring><span stýringar>. */
      .${BOX} ._afsl-grid ._ahop-section > div > span:last-child,
      .${BOX} ._afsl-grid ._cad-section > div > span:last-child{flex-basis:100%;margin-left:0!important;justify-content:flex-end;margin-top:9px}
      /* Strípa af innfærðu köflunum þeirra eigin kassa-útliti */
      .${BOX} ._ahop-section,
      .${BOX} ._cad-section,
      .${BOX} ._cpr-section{margin:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}
      /* 30.11.2026 — Gildandi kjör: ein tafla sem segir með heitum hvað gildir í hverjum flokki og hvaðan það kemur */
      .${BOX} ._afsl-kjor{padding:12px 15px 4px}
      .${BOX} ._afsl-kjor:empty{display:none}
      .${BOX} ._afsl-kt{background:#fff;border-radius:8px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(20,24,34,.14),0 2px 4px rgba(10,14,22,.12)}
      .${BOX} ._afsl-kh{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;padding:9px 12px;background:#17191d;color:#eef1f4;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase}
      .${BOX} ._afsl-kh small{font-size:11px;font-weight:500;letter-spacing:0;text-transform:none;color:#c9cfd9}
      .${BOX} ._afsl-kr{display:flex;align-items:baseline;gap:4px 14px;flex-wrap:wrap;padding:9px 12px;border-top:1px solid #e6eaf0;color:#141822;font-size:13.5px}
      .${BOX} ._afsl-kr > span:nth-child(1){flex:1 1 190px;min-width:0}
      .${BOX} ._afsl-kr > b{flex:1 1 150px;font-weight:700;font-variant-numeric:tabular-nums}
      .${BOX} ._afsl-kr > span:nth-child(3){flex:1 1 170px;color:#525b6b;font-size:12px}
      .${BOX} ._afsl-kr._fast > b{color:#1e3a8a}
      .${BOX} ._afsl-kr._pct > b,.${BOX} ._afsl-kr._flat > b{color:#166534}
      .${BOX} ._afsl-kr._none > b{color:#525b6b;font-weight:600}
      .${BOX} ._afsl-kf{padding:8px 12px;border-top:1px solid #e6eaf0;background:#f6f8fb;color:#3a4250;font-size:12px;line-height:1.45}
      .${BOX} ._afsl-still{padding:10px 15px 0;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#525b6b}
      .${BOX} ._ahop-chips{display:none!important}   /* taflan ber þetta nú með heitum */
      @media (max-width:820px){
        .${BOX} ._afsl-grid{grid-template-columns:1fr}
        .${BOX} ._afsl-grid > *:first-child{border-right:0;border-bottom:1px solid var(--brd)}
        .${BOX} ._afsl-ladder{margin-left:0;width:100%}
      }
      /* leturgólf á síma/í appi: 12 px */
      html[data-viewmode="mobile"] .${BOX} :is(._afsl-step, ._afsl-kh small, ._afsl-still),
      body.appmode .${BOX} :is(._afsl-step, ._afsl-kh small, ._afsl-still){font-size:12px}
    `;
    document.head.appendChild(s);
  }

  // ── Lesa virka stöðu ÚR köflunum sjálfum (engin sjálfstæð fyrirspurn) ─────
  function readState(box) {
    const sel = box.querySelector('._ahop-sel');
    const inp = box.querySelector('._cad-inp');
    const cprToggle = box.querySelector('._cpr-toggle');
    // Fjöldamerkið hjá Tilboðsverði er annaðhvort talan (span með tölu) eða
    // „engin" — við lesum textann fremur en að telja raðir, því listinn er
    // samanbrotinn og því ekki til í DOM þegar lokað er.
    let tilbod = 0;
    if (cprToggle) {
      const m = cprToggle.textContent.match(/Tilboðsverð\s*(\d+)/);
      if (m) tilbod = +m[1];
    }
    const pct = inp ? (parseFloat(inp.value) || 0) : 0;
    const hopur = sel && sel.value ? (sel.options[sel.selectedIndex] || {}).text || '' : '';
    return { tilbod, pct, hopur };
  }

  // ── GILDANDI KJÖR (30.11.2026) ───────────────────────────────────────────────────────────────────────────
  // Agnar 30.11.2026 (skjámynd af Sérkjörum Center Hótels): „Afsláttarkjörin þurfa að vera skýrari, kannski sameina þessi box í
  // betra skipulag". Boxin þrjú sögðu „4100 kr · 20% · 2500 kr · 2600 kr" án heita (heitið var aðeins í músarábendingu) og hausinn
  // „0 % sjálfvirkur afsláttur" þótt hópurinn réði. Nú stendur EFST ein tafla sem segir, flokk fyrir flokk, hvað gildir og hvaðan
  // það kemur — reiknuð með SÖMU reglum og Sala notar (DiscountEngine: fast verð hóps › % hóps, líka 0 % › sjálfvirkur afsláttur ›
  // listaverð). Boxin þrjú eru áfram óbreytt fyrir neðan sem stillingar; hér er ekkert vistað og engin regla endursögð í kóða.
  const kr = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr';
  // Hreint (prófað í test/afsl-kjor.test.cjs): tier = röðin úr discount_tiers eða null, pct = sjálfvirkur afsláttur, E = DiscountEngine
  function kjorLinur(tier, pct, E) {
    const flat = E.parsePct(pct) || 0;
    const hopur = tier && tier.virkt !== false ? 'Afsláttarhópur · ' + (tier.tier_name || 'ónefndur') : '';
    return E.CATEGORIES.map((c) => {
      const fast = E.tierFast(tier, c.key), p = E.tierPct(tier, c.key);
      if (fast !== null) return { flokkur: c.label, teg: 'fast', kjor: kr(fast) + ' án vsk', skyring: 'fast verð', heimild: hopur };
      if (p !== null) return p > 0 ? { flokkur: c.label, teg: 'pct', kjor: E.fmtPct(p) + ' % afsláttur', skyring: '', heimild: hopur }
        : { flokkur: c.label, teg: 'none', kjor: 'Listaverð', skyring: 'hópurinn gefur engan afslátt hér', heimild: hopur };
      if (flat > 0) return { flokkur: c.label, teg: 'flat', kjor: E.fmtPct(flat) + ' % afsláttur', skyring: '', heimild: 'Sjálfvirkur afsláttur' };
      return { flokkur: c.label, teg: 'none', kjor: 'Listaverð', skyring: '', heimild: '' };
    });
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function kjorHtml(rows, tilbod) {
    const fast = rows.some((r) => r.teg === 'fast');
    return '<div class="_afsl-kt"><div class="_afsl-kh">Gildandi kjör <small>svona verðleggst í Sölu, flokk fyrir flokk</small></div>' +
      rows.map((r) => '<div class="_afsl-kr _' + r.teg + '"><span>' + esc(r.flokkur) + '</span><b>' + esc(r.kjor) + (r.skyring ? ' <span style="font-weight:500;color:#525b6b;font-size:12px">· ' + esc(r.skyring) + '</span>' : '') + '</b><span>' + esc(r.heimild || '—') + '</span></div>').join('') +
      '<div class="_afsl-kf">' + (tilbod > 0 ? '<b>Tilboðsverð á ' + tilbod + (tilbod === 1 ? ' vöru' : ' vörum') + '</b> ganga framar töflunni fyrir þær vörur.' : 'Engin tilboðsverð á stökum vörum.') +
        (fast ? ' Fast verð gildir þegar það er lægra en listaverð vörunnar.' : '') + '</div></div>';
  }
  function renderKjor(box) {
    const el = box.querySelector('._afsl-kjor'); if (!el) return;
    const E = window.DiscountEngine; if (!E || !E.CATEGORIES || !E.tierFast) return;
    const sel = box.querySelector('._ahop-sel'); if (!sel) return;                    // hópakaflinn ekki kominn — engin hálf tafla
    const tiers = (window.Afslattarhopar && Afslattarhopar.tiers && Afslattarhopar.tiers()) || [];
    const tier = sel.value ? (tiers.find((t) => String(t.id) === String(sel.value)) || null) : null;
    if (sel.value && !tier) return;                                                   // hópur valinn en hóparnir ekki hlaðnir enn
    const st = readState(box);
    const html = kjorHtml(kjorLinur(tier, st.pct, E), st.tilbod);
    if (el.__afslHtml === html) return;                                               // sama regla og hausinn: aldrei skrifa sama efni aftur
    el.__afslHtml = html;
    el.innerHTML = html;
  }

  function renderHead(box) {
    const head = box.querySelector('._afsl-head');
    if (!head) return;
    const st = readState(box);
    const step = (on, label) =>
      '<span class="_afsl-step' + (on ? ' _on' : '') + '">' + (on ? '●' : '○') + ' ' + label + '</span>';
    const arrow = '<span class="_afsl-arrow">›</span>';
    const html =
      '<span class="_afsl-title">💸 Afslættir &amp; verð</span>' +
      '<span style="font-size:10.5px;color:var(--ink3)">efsta virka þrepið ræður verðinu í Sölu</span>' +
      '<span class="_afsl-ladder">' +
        step(st.tilbod > 0, 'Tilboðsverð' + (st.tilbod ? ' · ' + st.tilbod : '')) + arrow +
        step(!!st.hopur, st.hopur ? 'Hópur · ' + st.hopur : 'Hópur') + arrow +
        step(st.pct > 0, st.pct > 0 ? st.pct + '% af öllu' : 'Sjálfvirkt %') +
      '</span>';
    // 18.09.2026 — MÆLT með tools/smoke/arekstrar.js (kyrrðarpróf, „5S ehf.",
    // 8 sek): þessi lína skrifaði STAFRÉTT sama efni 23× og bjó til 132 DOM-
    // hreyfingar (._afsl-title + span + ._afsl-ladder, 44 hver, ~176 ms á milli).
    // `innerHTML =` skiptir út öllum börnum líka þegar ekkert breyttist; það er
    // childList-breyting í #companies-main, sem endurræsir vaktina neðar í
    // þessari skrá, sem kallar build(), sem kallar hingað aftur. Sjálfkveikja —
    // og hún kveikti líka á vaktinni í 328 (sjá þar).
    //
    // Borið saman við það sem VIÐ skrifuðum síðast, ekki við `head.innerHTML`:
    // vafrinn endurraðar style-eiginleikum þegar hann les innerHTML til baka
    // (`.12` → `0.12`, `#fff` → `rgb(...)`) og þema-pappi getur bætt við
    // `!important`. Þess vegna var samanburður við innerHTML í 328 alltaf ósatt
    // og gagnslaus. Eiginleiki á hnútnum sjálfum hverfur með hnútnum, svo nýr
    // haus fær alltaf sína teikningu.
    //
    // Mæling (8 sek, tvö félög, víxlað fram og til baka á skránni til að
    // staðfesta): „5S ehf." 204 → 0 hreyfingar, „Miklatorg hf (Ikea)" 138 → 0.
    // Þessi staður einn: 132 → 0. Útkoman er stafrétt sú sama — sami hnútalisti,
    // sömu auðkenni; aðeins hreyfingin hvarf.
    //
    // ÞETTA SLÖKKTI Á PENINGAVÖRN. 271-visit-year-lock bíður eftir 400 ms KYRRÐ
    // áður en hann leggur græna „✅ Búið <ár> — skýrsla og reikningur frágengin ·
    // 🔒 smelltu til að opna" borðann yfir REIKNINGUR-hlutann. Lykkjan hér sló á
    // ~176 ms fresti, svo teljarinn hans núllaðist alltaf og apply() keyrði
    // ALDREI. Mælt á Miklatorg hf (ár 2026 frágengið): ._vyl-overlay og
    // ._vyl-banner vantaði alveg úr DOM-inu fyrir, birtast eftir. Læsingin sem
    // á að hindra að tvírukkað sé fyrir sömu úttekt var þögul allan tímann.
    if (head.__afslHtml === html) return;
    head.__afslHtml = html;
    head.innerHTML = html;
  }

  // ── Byggja/viðhalda kassanum ──────────────────────────────────────────────
  function build() {
    const main = document.getElementById('companies-main');
    if (!main) return;
    const found = SECTIONS.map(s => main.querySelector(s));
    // Bíðum þar til a.m.k. einn kafli er kominn — hinir tveir sprauta sér inn
    // síðar og eru þá dregnir inn af sama fall-i (sjá observer neðar).
    if (!found.some(Boolean)) return;

    ensureCss();
    let box = main.querySelector('.' + BOX);
    if (!box) {
      box = document.createElement('div');
      box.className = BOX;
      box.innerHTML =
        '<div class="_afsl-head"></div>' +
        '<div class="_afsl-kjor"></div>' +
        '<div class="_afsl-still">Breyta kjörum</div>' +
        '<div class="_afsl-grid"><div class="_afsl-slot-hop"></div><div class="_afsl-slot-pct"></div></div>' +
        '<div class="_afsl-wide _afsl-slot-cpr"></div>';
      // Þar sem fyrsti kaflinn stóð — svo kassinn lendi á sama stað á síðunni.
      const anchor = found.find(Boolean);
      anchor.parentNode.insertBefore(box, anchor);
    }

    // Færa kaflana á sinn stað (lifandi hnútar → allir hlustarar halda sér).
    const slots = [
      ['._ahop-section', '._afsl-slot-hop'],
      ['._cad-section', '._afsl-slot-pct'],
      ['._cpr-section', '._afsl-slot-cpr']
    ];
    slots.forEach(([sec, slot]) => {
      const el = main.querySelector(sec);
      const target = box.querySelector(slot);
      if (el && target && el.parentNode !== target) target.appendChild(el);
    });

    // Tómur helmingur lítur út eins og villa — fela hann þar til kaflinn kemur.
    const hop = box.querySelector('._afsl-slot-hop');
    const pct = box.querySelector('._afsl-slot-pct');
    const grid = box.querySelector('._afsl-grid');
    if (grid && hop && pct) {
      const nHop = !!hop.firstElementChild, nPct = !!pct.firstElementChild;
      hop.style.display = nHop ? '' : 'none';
      pct.style.display = nPct ? '' : 'none';
      grid.style.display = (nHop || nPct) ? '' : 'none';
      // Einn eftir → hann fær alla breiddina og enga skiptilínu.
      grid.style.gridTemplateColumns = (nHop && nPct) ? '' : '1fr';
      if (hop) hop.style.borderRight = (nHop && nPct) ? '' : '0';
    }
    const cpr = box.querySelector('._afsl-slot-cpr');
    if (cpr) cpr.style.display = cpr.firstElementChild ? '' : 'none';

    renderHead(box);
    renderKjor(box);
  }

  // ── Fylgjast með: kaflarnir þrír koma inn á mismunandi tíma og endur-teikna
  // sig sjálfir við vistun. Debounce-að svo okkar eigin færslur valdi ekki lykkju.
  function attach() {
    const main = document.getElementById('companies-main');
    if (!main) { setTimeout(attach, 700); return; }
    // 12.10.2026 (afköst, „setja í eitt load"): var debounce (220 ms þögn). Á meðan prófíll teiknast er aldrei þögn,
    // svo kassinn myndaðist fyrst ~2,7–3,3 s eftir opnun (mælt á Center Hótel) þótt fyrsti kaflinn kæmi eftir 0,56 s.
    // Nú throttle: mest á ~220 ms fresti, líka á meðan síðan hreyfist. build() er hæfistætt — færir kafla aðeins ef
    // þeir eru á röngum stað og haus-samanburðurinn (__afslHtml) skrifar ekki sama efni — svo engin lykkja (vaktin
    // hlustar aðeins á childList).
    let t = 0, sidast = 0;
    new MutationObserver(() => {
      if (t) return;
      t = setTimeout(() => { t = 0; sidast = Date.now(); build(); }, Math.max(60, 220 - (Date.now() - sidast)));
    }).observe(main, { childList: true, subtree: true });
    // Haus-samantektin þarf líka að fylgja innslætti (%-reiturinn) og vali.
    main.addEventListener('input', e => {
      if (e.target.closest && e.target.closest('._cad-inp')) {
        const box = main.querySelector('.' + BOX);
        if (box) { renderHead(box); renderKjor(box); }
      }
    });
    setTimeout(build, 1200);
  }
  attach();

  window.AfslattarKassi = { rebuild: build, kjorLinur, kjorHtml, version: 'v2' };
  console.log('[patch-307] 💸 Afsláttar-kassinn — hópur + sjálfvirkt % + tilboðsverð í einum ramma');
})();
