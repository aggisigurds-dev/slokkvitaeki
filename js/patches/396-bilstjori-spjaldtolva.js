/* === BÍLSTJÓRI Á SPJALDTÖLVU (396) — 22.09.2026 ===
 *
 * Agnar: „Can you also make bilstjori in powerful tablet mode".
 *
 * Á 1180 px spjaldtölvu var Bílstjórinn ein mjó súla: kortið 190 px hátt bandi
 * yfir allri breiddinni, og undir því sást EITT stopp í einu — restin af
 * skjánum fór í loft. Í bílnum er þetta skjárinn sem maður les með annarri
 * hendinni á stýrinu, svo plássið á að vinna.
 *
 * Á ≥900 px verður sýnin TVEIR DÁLKAR:
 *   • vinstra megin leitin, síurnar og stoppalistinn — það sem maður snertir,
 *   • hægra megin kortið, hátt og FAST (sticky) svo það fylgir þegar listinn
 *     skrunast. Kortið er þá jafn hátt og skjárinn, ekki 190 px band.
 *   • hausinn, framvindan og „Keyra leið dagsins" ná yfir báða dálka.
 *
 * Snertifletir: Maps · Hringja · Merkja búið fá 52 px hæð og stærra letur.
 *
 * Síminn er ÓSNERTUR (allt inni í @media (min-width:900px)) og 219 sjálft er
 * ekki snert — þetta er stílblað ofan á. Leaflet þarf að vita af nýju hæðinni,
 * svo hjúpurinn sendir resize-atburð þegar útlitið tekur gildi; Leaflet hlustar
 * á hann sjálfgefið og teiknar flísarnar upp á nýtt.
 */
(() => {
  if (window.__bsSpjald396) return;
  window.__bsSpjald396 = true;

  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif';
  const METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
  const STRIPE = 'repeating-linear-gradient(108deg,rgba(255,255,255,.05) 0 1px,transparent 1px 5px),';

  // 09.12.2026 (Agnar: „festa síðuna í Mobile/Tablet view … hoppar á milli þegar maður opnar fyrirtæki og til baka"):
  // spjaldtölvu-útlitið fylgir nú data-viewmode (Sími/Tafla/Skjár) en EKKI hreinni breidd — svo sími Agnars í
  // tölvuútgáfu (~1230px) sýni samt síma-útlit. Pin-takkar í 219 setja viewmode (SlokkViewMode.apply). html.bs-tafla
  // merkir að spjaldtölvu-útlit sé virkt; 219 gátar síma-reglur á html:not(.bs-tafla).
  function erTafla() {
    if (window.innerWidth < 760) return false;
    try {
      const vm = document.documentElement.getAttribute('data-viewmode');
      if (vm === 'mobile') return false;
      if (vm === 'table' || vm === 'desktop') return true;
    } catch (_) {}
    return window.innerWidth >= 900;
  }
  function setMode() {
    try { document.documentElement.classList.toggle('bs-tafla', erTafla()); } catch (_) {}
  }
  // Gátar hverja CSS-reglu (línu) á html.bs-tafla í stað @media breiddar; höndlar komma-aðgreind sértæki og html.<klasa>.
  function gate(rule) {
    const i = rule.indexOf('{'); if (i < 0) return rule;
    const sels = rule.slice(0, i).split(',').map(s => s.trim().replace(/^html((?:\.[\w-]+)*)/, 'html$1.bs-tafla'));
    return sels.join(',') + rule.slice(i);
  }

  function css() {
    const R = 'html body #view-bilstjori ._bs-root';
    return [
      // ── Tveir dálkar ─────────────────────────────────────────────────────
      // 07.10.2026 (Agnar: „þegar maður opnar Bílstjóra í tölvunni opnist tablet view“): 219 læsir rótinni
      // við 440 px á ≥1100 px (sími-rammi miðjaður á skrifstofuskjá) — gridið skipti þá 440 px í 68 + 360 og
      // vinstri dálkurinn var klipptur (mælt 1400 px: listi 68 px, kort 360 px). Rótin fær fulla breidd hér og
      // dálkarnir snúa eins og á striganum: listinn 360–400 px til vinstri, kortið fær restina.
      R + '.bt.screen,html body #view-bilstjori #_bs-root.bt.screen{max-width:100%!important}',
      'html body #view-bilstjori .bt .dock,html body #view-bilstjori .bt.screen .dock{max-width:100%!important}',
      R + '{display:grid!important;grid-template-columns:minmax(360px,400px) minmax(0,1fr)!important;' +
        'column-gap:12px!important;align-content:start!important}',
      // Staðsetningin sjálf er sett inline af raða() — eftir INNIHALDI, ekki
      // raðnúmeri. Fyrsta útgáfan notaði :nth-child og þá lenti kortið utan
      // dálksins um leið og 219 teiknaði börnin í annarri röð (mælt: hægri
      // dálkurinn stóð tómur og „Dagurinn í dag" sat þar sem kortið átti að vera).
      R + '>[data-bs-svaedi="kort"]{position:sticky!important;top:8px!important;align-self:start!important;padding:12px 12px 0 0!important}',
      R + '>[data-bs-svaedi="listi"]{min-width:0!important}',

      // Kortið hátt — ekki 190 px band. 190 px af 820 px skjá er 23%; hér fær það
      // það sem eftir stendur þegar haus, framvinda og dokkan eru dregin frá.
      // Hæðin verður að fara á `.map`-umgjörðina: 219 setur
      // `.bt .map #_bs-mapcanvas{position:absolute;inset:0}` svo striginn fylgir
      // henni. Fyrsta atlagan setti hæð á strigann sjálfan og kortið stóð tómt.
      'html.bs-tafla body #view-bilstjori ._bs-root .map{height:calc(100vh - 268px)!important;min-height:420px!important;border-radius:2px!important;overflow:hidden!important}',
      'html body #view-bilstjori #_bs-mapcanvas{border-radius:2px!important}',

      // ── 07.10.2026 (Agnar: „taka út Agnar og Hákon kassana, hafa bara nafnið í þessu rauða, lækka hæðina á
      //    fyrirtækja boxunum“): starfsmanna-spjöldin undir DAGURINN Í DAG hverfa á spjaldtölvunni — nafnarofinn
      //    (rauða flísin) stendur einn. Stoppspjöldin þéttast: mælt 1400 px fyrir ≈ 230 px hvert, eftir ≈ 150 px.
      'html body #view-bilstjori #_bs-vakt>div:not(:first-child){display:none!important}',
      'html body #view-bilstjori #_bs-vakt>#_bs-manudur{display:flex!important}',   // mánaðarstrimillinn er líka barn #_bs-vakt — má ekki hverfa með spjöldunum
      'html body #view-bilstjori #_bs-vakt>div:first-child{margin-bottom:2px!important}',
      'html body #view-bilstjori #_bs-list{gap:8px!important}',
      'html body #view-bilstjori .bt .stop__body{padding:8px 10px 8px 14px!important;gap:10px!important}',
      'html body #view-bilstjori .bt .badge{width:28px!important;height:28px!important;font-size:12px!important}',
      'html body #view-bilstjori .bt .stop__name{font-size:14px!important}',
      'html body #view-bilstjori .bt .stop__addr{font-size:12px!important;margin-top:1px!important}',
      'html body #view-bilstjori .bt .stop__body>div>div:last-of-type:not(._bsnota){margin-top:4px!important}',
      'html body #view-bilstjori ._bsnota{margin-top:5px!important}',
      'html body #view-bilstjori ._bsnota input{height:32px!important;font-size:13px!important}',
      // NB: _bs-list er AUÐKENNI (sjá 397) — ._bs-list hitti aldrei, 52 px reglan hér fyrir neðan heldur ekki.
      'html body #view-bilstjori #_bs-list .stop__actions .act{min-height:36px!important;height:36px!important;font-size:12.5px!important}',
      'html body #view-bilstjori .bt .stop__body>div>div:last-of-type:not(._bsnota){flex-wrap:nowrap!important}',
      'html body #view-bilstjori .bt .stop__meta{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      'html body #view-bilstjori .bt .stop .pill{white-space:nowrap!important;flex:none!important}',   // „Í lagi 2026“ braut sig í tvær línur (43 px)
      // 07.10.2026 (Agnar: „fyrst þetta er ekki lengur í símanum þá má taka hringja takkann sjálfan út“) — spjaldtölvan hringir ekki.
      'html body #view-bilstjori .bt .stop__actions .act--call{display:none!important}',
      // Fyrirtækjaspjaldið (smellur á punkt) rann inn sem 440 px sími-dálkur í MIÐJUNNI yfir kortinu (Agnar: „símalookið
      // kemur ef maður ýtir á punkt“). Á spjaldtölvunni leggst það að hægri brún, 480 px breitt, kortið sést áfram vinstra megin.
      // 07.10.2026 (Agnar: „þegar maður opnar fyrirtækið og er að vinna í tækjunum þá mætti það alveg koma í staðinn fyrir
      //    kortið“): spjaldið tekur kortdálkinn — frá 412 px (listi 400 + bil 12) að hægri brún — listinn sést áfram vinstra megin.
      'html body ._bs-sheet.bt.screen{left:412px!important;right:0!important;width:auto!important;max-width:none!important;box-shadow:-18px 0 40px -20px rgba(0,0,0,.7)!important;border-left:1px solid #000}',
      'html body ._bs-sheet .dock{left:412px!important;right:0!important;width:auto!important;max-width:none!important}',
      // :has() á body er bannað (audit-kyrrd) — klasinn _spjald-opid er settur á #view-bilstjori með vakt hér neðar.
      'html body #view-bilstjori._spjald-opid ._bs-root>[data-bs-svaedi="kort"]{visibility:hidden!important}',

      // ── Mánaðarskoðunin (Agnar 07.10: „það sem er með mánaðarskoðunina núverandi mánuð, það sem er eftir og í vinnslu“)
      'html body #view-bilstjori #_bs-manudur{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0 2px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);font-family:' + MONO + ';font-size:11.5px;color:#c7ccd3}',
      'html body #view-bilstjori #_bs-manudur b{color:#fff;font-size:13px}',
      'html body #view-bilstjori #_bs-manudur .mn{font-weight:800;letter-spacing:.08em;color:#d9b25a;text-transform:uppercase}',
      'html body #view-bilstjori #_bs-manudur i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;vertical-align:-1px}',
      'html body #view-bilstjori #_bs-manudur .sl{margin-left:auto;color:#8a93a5}',

      // ── 07.10.2026 (Agnar: „setja sem í sama þema og allt hitt“): spjaldtölvu-sýnin í Brunastál C — stálgrár
      //    röndóttur grunnur, silfur-/málmtakkar í stað grænu og bláu, Playfair-titill, JetBrains Mono á tölum.
      //    Síminn (<900 px) heldur Bílstjóra-þemanu úr 219 óbreyttu.
      'html body #view-bilstjori ._bs-root.bt{font-family:' + SANS + '!important;background:#e2e6ec!important;background-image:repeating-linear-gradient(108deg,rgba(255,255,255,.34) 0 1px,transparent 1px 4px),linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)!important}',
      'html body #view-bilstjori{background:#1f2126!important}',
      'html body #view-bilstjori .bt .topbar__title{font-family:"Playfair Display",Georgia,serif!important;font-weight:800!important;font-size:20px!important}',
      'html body #view-bilstjori .bt .topbar__sub,html body #view-bilstjori ._bs-prog2,html body #view-bilstjori #_bs-prog2{font-family:' + MONO + '!important}',
      'html body #view-bilstjori .bt .search{height:42px!important;border-radius:8px!important;border:1px solid rgba(20,24,34,.2)!important;box-shadow:none!important}',
      'html body #view-bilstjori .bt .seg__btn{height:40px!important;border-radius:8px!important;border:1px solid rgba(20,24,34,.2)!important;background:linear-gradient(180deg,#fdfdfe,#e3e7ee)!important;color:#1f2530!important;font-size:12.5px!important;font-weight:700!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.08)!important}',
      'html body #view-bilstjori .bt .seg__btn.is-active{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)!important;color:#fff!important;border-color:#000!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.12)!important}',
      'html body #view-bilstjori #_bs-vakt>div:first-child span{color:#1f2530!important;font-family:' + MONO + '!important;font-size:10px!important;letter-spacing:.16em!important}',
      // án starfsmanns er takkinn gegnsær með hvítu letri (219, á dökkum símahaus) — hér stendur hann á ljósu stáli (mælt 1,1:1)
      'html body #view-bilstjori #_bs-empchip[style*="background:transparent"]{color:#2b313c!important}',
      'html body #view-bilstjori #_bs-manudur{background:#fff!important;border:1px solid rgba(20,24,34,.16)!important;color:#3a4250!important}',
      'html body #view-bilstjori #_bs-manudur b{color:#11141c!important}html body #view-bilstjori #_bs-manudur .mn{color:#8a5a0c!important}html body #view-bilstjori #_bs-manudur .sl{color:#5b6472!important}',
      'html body #view-bilstjori .bt .stop{border-radius:10px!important;border:1px solid rgba(20,24,34,.14)!important;box-shadow:0 1px 2px rgba(0,0,0,.06)!important}',
      'html body #view-bilstjori .bt .stop__rail{width:4px!important}',
      'html body #view-bilstjori .bt .badge{background:#1f2530!important;box-shadow:0 0 0 1px #1f2530!important;font-family:' + MONO + '!important}',
      'html body #view-bilstjori .bt .badge--todo{background:#c92a2a!important;box-shadow:0 0 0 1px #c92a2a!important}html body #view-bilstjori .bt .badge--done{background:#16783f!important;box-shadow:0 0 0 1px #16783f!important}',
      'html body #view-bilstjori .bt .stop__addr,html body #view-bilstjori .bt .stop__meta{font-family:' + MONO + '!important}',
      'html body #view-bilstjori .bt .stop__actions .act{background:#f3f5f8!important;color:#1f2530!important;font-weight:700!important}',
      'html body #view-bilstjori .bt .act--done{background:#eef7f0!important;color:#0f5c33!important}html body #view-bilstjori .bt .act--done.is-done{background:linear-gradient(180deg,#1f9d5a,#0f6e3a)!important;color:#fff!important}',
      'html body #view-bilstjori .bt .dock{background:linear-gradient(180deg,rgba(226,230,236,0),rgba(226,230,236,.96) 42%)!important}',
      // fyrirtækjaspjaldið (._bs-sheet) — sama klæðning
      'html body ._bs-sheet.bt{font-family:' + SANS + '!important;background:#e2e6ec!important;background-image:repeating-linear-gradient(108deg,rgba(255,255,255,.34) 0 1px,transparent 1px 4px),linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)!important}',
      'html body ._bs-sheet .card{border-radius:10px!important;border:1px solid rgba(20,24,34,.14)!important;box-shadow:0 1px 2px rgba(0,0,0,.06)!important}',
      'html body ._bs-sheet .sec-label{font-family:' + MONO + '!important;font-size:10px!important;letter-spacing:.16em!important;color:#6b7483!important}',
      'html body ._bs-sheet .field{border-radius:8px!important;border:1px solid rgba(20,24,34,.18)!important;background:#fff!important}',
      'html body ._bs-sheet .btn{border-radius:8px!important}',
      'html body ._bs-sheet .btn--light{background:linear-gradient(180deg,#fdfdfe,#e3e7ee)!important;border:1px solid rgba(20,24,34,.2)!important;color:#1f2530!important}',
      'html body ._bs-sheet .btn--dark{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)!important;border:1px solid #000!important}',
      'html body ._bs-sheet .seg__btn{height:40px!important;border-radius:8px!important;border:1px solid rgba(20,24,34,.2)!important;background:linear-gradient(180deg,#fdfdfe,#e3e7ee)!important;color:#1f2530!important;font-weight:700!important}',
      'html body ._bs-sheet .seg__btn.is-active{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)!important;color:#fff!important;border-color:#000!important}',
      'html body ._bs-sheet .topbar .topbar__title,html body ._bs-sheet .topbar div[style*="font-weight:800"]{font-family:"Playfair Display",Georgia,serif!important}',

      // ── Snertifletir í listanum ──────────────────────────────────────────
      'html body #view-bilstjori ._bs-list{padding-bottom:12px!important}',

      // ── Haus og framvinda í Miðakerfinu ─────────────────────────────────
      'html body #view-bilstjori header.topbar{background-image:' + STRIPE + METAL + '!important;border-bottom:1px solid #23262c!important}',
      'html body #view-bilstjori ._bs-prog2{background-image:' + STRIPE + METAL + '!important;font-family:' + MONO + '!important}',
      'html body #view-bilstjori ._bs-vakt{font-family:' + MONO + '!important;letter-spacing:.06em!important}',
      'html body #view-bilstjori .dock{font-family:' + SANS + '!important}',
      // ── Google-leið í stað pinnanna (Agnar 07.10: „að þetta sé inni í glugganum í stað kortsins“) ──
      'html body #view-bilstjori #_bs-leid-rofi{position:absolute;left:10px;top:10px;z-index:1200;display:flex;gap:4px;padding:3px;border-radius:9px;background:rgba(31,37,48,.92);border:1px solid #000}',
      'html body #view-bilstjori #_bs-leid-rofi button{height:32px;padding:0 12px;border-radius:7px;border:1px solid transparent;background:transparent;color:#c7ccd3;font:700 12.5px ' + SANS + ';cursor:pointer}',
      'html body #view-bilstjori #_bs-leid-rofi button._on{background:linear-gradient(180deg,#fdfdfe,#e3e7ee);color:#1f2530;border-color:rgba(20,24,34,.2)}',
      'html body #view-bilstjori #_bs-leid{position:absolute;inset:0;z-index:1100;background:#e9e5dc;display:none}',
      'html body #view-bilstjori ._bs-root .map._leid #_bs-leid{display:block}',
      'html body #view-bilstjori #_bs-leid iframe{width:100%;height:100%;border:0;display:block}',
      'html body #view-bilstjori #_bs-leid .skil{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(520px,90%);padding:18px 20px;border-radius:10px;background:#fff;border:1px solid rgba(20,24,34,.2);font:13.5px/1.5 ' + SANS + ';color:#1f2530;box-shadow:0 18px 40px -16px rgba(0,0,0,.5)}',
      'html body #view-bilstjori #_bs-leid .skil b{display:block;font-family:"Playfair Display",Georgia,serif;font-size:18px;margin-bottom:6px}',
      'html body #view-bilstjori #_bs-leid .skil code{font-family:' + MONO + ';font-size:12px;background:#f3f5f8;padding:1px 5px;border-radius:4px}',

      // ── 27.11.2026: SKJÁRINN SEM APP — ekkert skrunar nema stoppalistinn ─────────────────────────────────
      // Rótin er jafn há og sýnin (sem er position:fixed í 219), ekki 100vh: á Android er 100vh hærra en sýnilegi
      // glugginn. Raðirnar: haus · framvinda|Keyra · leit|síur · dagstölur · listi (1fr). Kortið fyllir hægri dálk.
      // Þessar reglur standa SÍÐAST í blaðinu og bera [data-bs-svaedi] sem raða() setur, svo þær vinna þær eldri.
      'html body #view-bilstjori{overflow:hidden!important}',
      R + '.bt.screen,' + R + '{height:100%!important;min-height:0!important;padding-bottom:0!important;box-sizing:border-box!important;overflow:hidden!important;' +
        'grid-template-rows:auto auto auto auto minmax(0,1fr)!important}',
      // Haus: 100 px → um 56 px
      R + '>header.topbar[data-bs-svaedi="haus"]{position:static!important;padding:7px 14px!important;min-height:0!important;gap:10px!important}',
      R + '>header.topbar[data-bs-svaedi="haus"] .icon-btn{width:44px!important;height:44px!important}',
      // Framvinda í vinstri dálki, Keyra-takkinn við hliðina yfir kortinu (var föst rönd neðst)
      R + '>[data-bs-svaedi="prog"]{padding:7px 12px 9px 14px!important;align-self:stretch!important;display:flex;flex-direction:column;justify-content:center}',
      R + '>.dock[data-bs-svaedi="keyra"]{position:static!important;left:auto!important;right:auto!important;bottom:auto!important;z-index:auto!important;' +
        'max-width:none!important;margin:0!important;padding:6px 12px 6px 0!important;background:' + STRIPE + METAL + '!important;align-self:stretch!important;align-items:center!important}',
      R + '>.dock[data-bs-svaedi="keyra"] .btn{height:46px!important;font-size:15px!important}',
      // Leit vinstra megin, allar sjö síurnar í EINNI röð hægra megin (voru þrjár raðir í vinstri dálki)
      R + '>[data-bs-svaedi="leit"]{padding:8px 0 8px 12px!important}',
      R + '>[data-bs-svaedi="leit"] .search{height:44px!important}',
      R + '>[data-bs-svaedi="siur"]{flex-direction:row!important;align-items:center!important;gap:6px!important;padding:8px 12px 8px 0!important;min-width:0!important}',
      R + '>[data-bs-svaedi="siur"] .seg{display:flex!important;flex-wrap:nowrap!important;gap:6px!important;min-width:0!important}',
      R + '>[data-bs-svaedi="siur"] ._bs-seg{flex:4 1 0!important}',
      R + '>[data-bs-svaedi="siur"] ._bs-akstur{flex:3 1 0!important}',
      R + '>[data-bs-svaedi="siur"] .seg__btn{flex:1 1 0!important;min-width:0!important;height:44px!important;padding:0 4px!important;font-size:12px!important;line-height:1.15!important;white-space:normal!important;overflow:hidden!important}',
      // Dagstölur þéttar; listinn skrunar einn og endar ofan við fljótandi „Spyrja sérfræðing“
      R + '>[data-bs-svaedi="vakt"]{padding:2px 0 0 12px!important}',
      // Dagstölur í hausnum (≥1100 px): ein ljós flís hægra megin við titilinn, vinstra megin við haustakkana (312 px; útlitsrofinn bættist við 09.12 og flísin lá yfir honum, mælt 10.12)
      R + '>[data-bs-svaedi="vakt-haus"]{z-index:120!important;align-self:center!important;justify-self:end!important;margin:0 312px 0 300px!important;padding:3px 6px 3px 10px!important;' +
        'display:flex!important;flex-direction:row-reverse!important;align-items:center!important;gap:10px!important;min-width:0!important;max-width:calc(100% - 612px)!important;' +
        'border-radius:10px!important;background:linear-gradient(180deg,#fdfdfe,#e3e7ee)!important;border:1px solid #000!important;overflow:hidden!important}',
      R + '>[data-bs-svaedi="vakt-haus"]>div:first-child{margin:0!important;flex:none!important}',
      R + '>[data-bs-svaedi="vakt-haus"]>div:first-child>span{display:none!important}',
      R + '>[data-bs-svaedi="vakt-haus"] #_bs-empchip{margin-left:0!important;height:34px!important;white-space:nowrap!important}',
      R + '>[data-bs-svaedi="vakt-haus"]>#_bs-manudur{margin:0!important;padding:0!important;border:0!important;background:transparent!important;flex-wrap:nowrap!important;white-space:nowrap!important;gap:9px!important;min-width:0!important}',
      '@media (max-width:1239px){' + R + '>[data-bs-svaedi="vakt-haus"]>#_bs-manudur .sl{display:none!important}}',
      R + '>[data-bs-svaedi="listi"]{overflow-y:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;min-height:0!important;padding:8px 0 14px 12px!important}',
      // Stoppspjaldið: 234 px → um 185 px (mælt 27.11.2026). Staða + tækjalína í EINNI línu (reglan frá 07.10 hitti ekki lengur:
      // Hleðslu-línan (466) bættist við á eftir, svo :last-of-type var orðin önnur lína), og kúnnapunkturinn (237) fer í hornið
      // í stað þess að taka eigin línu undir tökkunum.
      // (Prófað 27.11 og hætt við: flex-wrap:nowrap hér sparaði 27 px á spjald en klippti mánaðarrofann 📅 … ▾ af spjöldum
      //  með langa stöðuflís, t.d. „Útrunnið (Febrúar, 25)“. Rofinn verður að sjást.)
      'html body #view-bilstjori #_bs-list .stop__body>div>.stop__addr+div{margin-top:5px!important}',
      'html body #view-bilstjori #_bs-list .stop>.cb-dot{position:absolute!important;top:9px!important;right:9px!important;margin:0!important}',
      'html body #view-bilstjori #_bs-list .stop__name{padding-right:22px!important}',
      // Mánaðarflísarnar eru takkar (sía listann og kortið); valin flís er dökk
      'html body #view-bilstjori #_bs-manudur button{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;height:34px;padding:0 9px;margin:0;border-radius:8px;' +
        'border:1px solid rgba(20,24,34,.22);background:linear-gradient(180deg,#fdfdfe,#e3e7ee);color:#3a4250;font:inherit;cursor:pointer;white-space:nowrap}',
      'html body #view-bilstjori #_bs-manudur button._on{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);color:#fff;border-color:#000}',
      'html body #view-bilstjori #_bs-manudur button._on b{color:#fff!important}',
      R + '>[data-bs-svaedi="vakt-haus"]>#_bs-manudur{gap:6px!important}',
      // Rofinn Listi | Myndir við leitarreitinn (sama útlit og Pinnar | Google-leið)
      R + '>[data-bs-svaedi="leit"]{display:flex!important;align-items:center!important;gap:8px!important}',
      R + '>[data-bs-svaedi="leit"] .search{flex:1 1 auto!important;min-width:0!important}',
      'html body #view-bilstjori #_bs-syn{flex:none;display:flex;gap:3px;padding:3px;border-radius:9px;background:rgba(31,37,48,.92);border:1px solid #000}',
      'html body #view-bilstjori #_bs-syn button{height:36px;padding:0 11px;border-radius:7px;border:1px solid transparent;background:transparent;color:#c7ccd3;font:700 12.5px ' + SANS + ';cursor:pointer}',
      'html body #view-bilstjori #_bs-syn button._on{background:linear-gradient(180deg,#fdfdfe,#e3e7ee);color:#1f2530;border-color:rgba(20,24,34,.2)}',
      // Sýnin „Myndir“: vinstri dálkur 30 % breiðari (400 → 520 px) og húsmynd hægra megin í hverju stoppi
      'html.bs-myndir body #view-bilstjori ._bs-root{grid-template-columns:minmax(360px,520px) minmax(0,1fr)!important}',
      'html.bs-myndir body ._bs-sheet.bt.screen{left:532px!important}',
      'html.bs-myndir body ._bs-sheet .dock{left:532px!important}',
      'html body #view-bilstjori #_bs-list .bs-mynd{flex:none;align-self:stretch;width:132px;min-height:96px;border-radius:8px;overflow:hidden;background:#dfe3ea;border:1px solid rgba(20,24,34,.14)}',
      'html body #view-bilstjori #_bs-list .bs-mynd img{width:100%;height:100%;object-fit:cover;display:block}',
      'html body #view-bilstjori #_bs-list .bs-mynd._tom{background:transparent;border:1px dashed rgba(20,24,34,.22)}',
      // „Spyrja sérfræðing“ (494) af listanum yfir á neðra vinstra horn kortsins
      'html.bs-spjald body .sa494{left:434px!important;bottom:22px!important}',
      'html.bs-spjald.bs-myndir body .sa494{left:554px!important}',
      // Fyrirtækjaspjaldið opið: það tekur kortdálkinn og á eigin fót þar („Á leið“ · „Klára úttekt“) — takkinn aftur til
      // vinstri svo hann liggi ekki ofan á fætinum, og dagstölurnar í hausnum víkja (6 px rönd af þeim stóð út undan spjaldinu).
      'html.bs-spjald.bs-fyrirtaeki-opid body .sa494{left:12px!important;bottom:12px!important}',
      'html body #view-bilstjori._spjald-opid ._bs-root>[data-bs-svaedi="vakt-haus"]{visibility:hidden!important}',
      // Listinn er flex-dálkur með fasta hæð: án flex:none ÞJAPPAST spjöldin niður í 0 px í stað þess að skruna (mælt: auður listi).
      R + '>[data-bs-svaedi="listi"]>*{flex:none!important}',
      // Kortið fyllir dálkinn niður úr (hæðin kemur af reitnum, ekki af 100vh-reikningi)
      R + '>[data-bs-svaedi="kort"]{position:static!important;align-self:stretch!important;min-height:0!important;padding:2px 12px 12px 0!important}',
      'html body #view-bilstjori ._bs-root>[data-bs-svaedi="kort"] .map{height:100%!important;min-height:0!important}',
      // Spjall-bólan flýtur neðst til hægri: zoom-takkar kortsins upp fyrir hana (bólan lá ofan á „−“)
      'html body #view-bilstjori .leaflet-bottom.leaflet-right .leaflet-control-zoom{margin-bottom:150px!important}',
    ].join('\n');
  }

  function inject() {
    let st = document.getElementById('_bsspjald-css');
    if (!st) {
      st = document.createElement('style');
      st.id = '_bsspjald-css';
      (document.head || document.documentElement).appendChild(st);
    }
    setMode();
    st.textContent = css().split('\n').map(gate).join('\n');
  }

  /* Hver hluti fær sinn reit — greindur á innihaldi svo röðin í 219 megi breytast.
   * Aðeins grid-staðsetning er sett; ekkert element er fært, falið eða smíðað. */
  /* Mánaðarskoðunin: fyrirtæki í þjónustu með skoðunarmánuð = núverandi mánuður, talin eins og 219 statusFor()
   * flokkar þau — búið (last_year_inspected = árið), í vinnslu (field_inspected_year = árið, skjöl eftir), eftir
   * (hvorugt). Lesið beint úr sömu gögnum og listinn (Companies.list + arsskodun_customers), ekkert sótt. */
  const MAN = ['Janúar','Febrúar','Mars','Apríl','Maí','Júní','Júlí','Ágúst','September','Október','Nóvember','Desember'];
  function manudur() {
    const vakt = document.getElementById('_bs-vakt');
    if (!vakt) return;
    if (!erTafla()) { const g = document.getElementById('_bs-manudur'); if (g) g.remove(); return; }
    const cos = (window.Companies && Companies.list) || [];
    const ars = (window.AppSettings && AppSettings.path && AppSettings.path('arsskodun_customers')) || {};
    const bru = (window.AppSettings && AppSettings.path && AppSettings.path('brunakerfi_customers')) || {};
    const cy = new Date().getFullYear(), cm = new Date().getMonth() + 1;
    let buid = 0, vinnsla = 0, eftir = 0;
    cos.forEach(c => {
      const a = ars[String(c.id)] || null;
      const inSv = (c && c.er_i_thjonustu === true) || (a && !(window.InServiceClients && InServiceClients.afskrad && InServiceClients.afskrad(c, a)) && (a.subscribed === true || a.equipment)) || !!bru[String(c.id)];
      if (!inSv || !a || +a.inspect_month !== cm) return;
      if (+a.last_year_inspected === cy) buid++;
      else if (+a.field_inspected_year === cy) vinnsla++;
      else eftir++;
    });
    // 27.11.2026 (Agnar: „vantar alveg filterinn til að geta valið það sem er t.d. eftir í mánuðinum“): tölurnar eru
    // TAKKAR sem sía listann og kortið. Talningin kemur þá úr lista 219 sjálfum (BsListi.manudur), svo talan á
    // flísinni er nákvæmlega fjöldinn sem birtist; eigin talning hér að ofan er aðeins varaleið ef 219 er eldri.
    const L = window.BsListi;
    if (L && L.manudur) { try { const t = L.manudur(); buid = t.buid; vinnsla = t.vinnsla; eftir = t.eftir; } catch (_) {} }
    const alls = buid + vinnsla + eftir;
    const valid = (L && L.seg && String(L.seg()).indexOf('m_') === 0) ? String(L.seg()).slice(2) : '';
    const flis = (k, inn) => (L && L.velja)
      ? '<button type="button" data-bs-man="' + k + '"' + (valid === k ? ' class="_on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + inn + '</button>'
      : '<span>' + inn + '</span>';
    const html = '<span class="mn">' + MAN[cm - 1] + '</span>' + flis('allt', '<b>' + alls + '</b> á skoðun') +
      flis('eftir', '<i style="background:#e23232"></i><b>' + eftir + '</b> eftir') +
      flis('vinnsla', '<i style="background:#e0a93e"></i><b>' + vinnsla + '</b> í vinnslu') +
      flis('buid', '<i style="background:#1f9d57"></i><b>' + buid + '</b> búið') +
      '<span class="sl">' + (alls ? Math.round((buid + vinnsla) / alls * 100) : 0) + ' % hafið</span>';
    let el = document.getElementById('_bs-manudur');
    if (!el) { el = document.createElement('div'); el.id = '_bs-manudur'; vakt.appendChild(el); }
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
  }

  /* ── 27.11.2026: ÖNNUR SÝN — „Myndir“ ───────────────────────────────────────────────────────────────────────
   * Agnar: „geturðu líka prófað að gera aðra sýn þar sem það sést mynd af húsinu líka … bara önnur sýn stilling, sem
   * má þá vera svona 30% breiðari en venjulega“. Rofinn Listi | Myndir situr við leitarreitinn. Í Myndir er vinstri
   * dálkurinn 520 px (400 × 1,3) og hvert stopp ber húsmyndina hægra megin.
   *   • Myndin er sú sem er ÞEGAR skráð á félagið (367, AppSettings co_bygging_mynd). Hér er EKKERT sótt: sjálfvirk
   *     sókn (Street View) kostar og á heima í 367. Félag án myndar fær daufan tóman ramma.
   *   • Valið er eitt fyrir allar vélar (Vidmot `bilstjori.syn`, regla 15.10.2026) og skrifast aðeins við smell.
   *   • Sýnin er spjaldtölvu-/tölvusýn (≥900 px). Síminn er ósnertur. */
  const SYN_V = 'bilstjori.syn';
  function synNu() {
    try { return (window.Vidmot && Vidmot.lesa && Vidmot.lesa(SYN_V, 'listi')) === 'myndir' ? 'myndir' : 'listi'; }
    catch (_) { return 'listi'; }
  }
  function myndSlod(id) {
    try { const m = window.ByggingMynd && ByggingMynd.lesaMynd && ByggingMynd.lesaMynd(id); return (m && m.url && !m.engin) ? String(m.url) : ''; }
    catch (_) { return ''; }
  }
  function synRofi(leit) {
    if (!leit) return;
    let r = document.getElementById('_bs-syn');
    if (!r) {
      r = document.createElement('div');
      r.id = '_bs-syn'; r.setAttribute('role', 'group'); r.setAttribute('aria-label', 'Sýn á stoppalista');
      r.innerHTML = '<button type="button" data-bs-syn="listi">Listi</button><button type="button" data-bs-syn="myndir">Myndir</button>';
    }
    if (r.parentNode !== leit) leit.appendChild(r);
    const s = synNu();
    r.querySelectorAll('button').forEach(b => {
      const on = b.dataset.bsSyn === s;
      if (b.classList.contains('_on') !== on) b.classList.toggle('_on', on);
      if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
    });
  }
  function myndir() {
    const a = erTafla() && synNu() === 'myndir';   // 09.12.2026: var innerWidth>=900 — virti ekki síma-festingu. Á 1230px síma Agnars (mobile-festur) var .bs-mynd sett inn EN .bs-tafla-stíllinn (gate) náði ekki til hennar → óstíluð, náttúruleg hæð = risamynd fyrst, lagaðist við fullscreen (resize). erTafla() virðir festinguna.
    const h = document.documentElement;
    if (h.classList.contains('bs-myndir') !== a) h.classList.toggle('bs-myndir', a);
    const listi = document.getElementById('_bs-list');
    if (!listi) return;
    if (!a) { listi.querySelectorAll('.bs-mynd').forEach(e => e.remove()); return; }
    listi.querySelectorAll('.stop').forEach(sp => {
      const body = sp.querySelector('.stop__body');
      if (!body || body.querySelector('.bs-mynd')) return;   // skrifa aðeins það sem vantar — raða() keyrir við hverja teikningu
      const url = myndSlod(sp.dataset.id);
      const d = document.createElement('div');
      d.className = 'bs-mynd' + (url ? '' : ' _tom');
      if (url) {
        const i = document.createElement('img');
        i.loading = 'lazy'; i.decoding = 'async'; i.alt = '';
        i.style.cssText = 'width:100%;height:100%;max-height:132px;object-fit:cover;display:block';   // 09.12.2026: innbyggt þak — myndin má ALDREI verða náttúruleg hæð (risa) þótt .bs-tafla-stíllinn nái ekki til hennar
        i.addEventListener('error', () => { d.classList.add('_tom'); i.remove(); });
        i.src = url;
        d.appendChild(i);
      }
      body.appendChild(d);
    });
  }
  function synHreinsa() {
    const r = document.getElementById('_bs-syn'); if (r) r.remove();
    try { myndir(); } catch (_) {}
  }

  /* ── Google-leið í kortdálknum ───────────────────────────────────────────
   * Maps Embed API (directions) í iframe ofan á Leaflet-kortinu. Upphaf = staðsetning tækisins
   * (geolocation) ef hún fæst, annars fyrsta stoppið. Lykillinn er window.GOOGLE_MAPS_EMBED_KEY
   * (js/config.js) — tómur lykill sýnir leiðbeiningu í stað villu. Lifandi leiðsögn er áfram
   * „Keyra leið dagsins“ → Google Maps-appið; þetta er yfirlitið. */
  let leidHam = false, leidUrl = '', stads = null;
  function leidKort() {
    const map = document.querySelector('#view-bilstjori ._bs-root .map');
    if (!map || innerWidth < 900) { const r = document.getElementById('_bs-leid-rofi'); if (r) r.remove(); return; }
    let rofi = document.getElementById('_bs-leid-rofi');
    if (!rofi) {
      rofi = document.createElement('div'); rofi.id = '_bs-leid-rofi';
      rofi.innerHTML = '<button type="button" data-leid="0">Pinnar</button><button type="button" data-leid="1">Google-leið</button>';
      rofi.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        leidHam = b.dataset.leid === '1'; leidUrl = '';
        if (leidHam && !stads && navigator.geolocation) navigator.geolocation.getCurrentPosition(pos => { stads = { lat: pos.coords.latitude, lng: pos.coords.longitude }; leidUrl = ''; leidKort(); }, () => {}, { maximumAge: 120000, timeout: 6000 });
        leidKort();
      });
      map.appendChild(rofi);
    }
    rofi.querySelectorAll('button').forEach(b => b.classList.toggle('_on', (b.dataset.leid === '1') === leidHam));
    let box = document.getElementById('_bs-leid');
    if (!box) { box = document.createElement('div'); box.id = '_bs-leid'; map.appendChild(box); }
    map.classList.toggle('_leid', leidHam);
    if (!leidHam) return;
    const key = (window.GOOGLE_MAPS_EMBED_KEY || '').trim();
    const stops = (window.Bilstjori && Bilstjori.routeStops) ? Bilstjori.routeStops() : [];
    const skil = h => { if (box._h !== h) { box.innerHTML = h; box._h = h; leidUrl = ''; } };
    if (!key) { skil('<div class="skil"><b>Vantar Google-lykil</b>Leiðin teiknast hér um leið og lykill fyrir Maps Embed API er kominn í <code>js/config.js</code> (línan <code>GOOGLE_MAPS_EMBED_KEY</code>). Þangað til opnar „Keyra leið dagsins“ hana í Google Maps.</div>'); return; }
    if (!stops.length) { skil('<div class="skil"><b>Engin stopp á leiðinni</b>Veldu aksturslista eða síu með stoppum sem eiga hnit.</div>'); return; }
    const pts = stops.slice(0, 21).map(s => s.lat + ',' + s.lng);
    const origin = stads ? stads.lat + ',' + stads.lng : pts.shift();
    const dest = pts.pop() || origin;
    const url = 'https://www.google.com/maps/embed/v1/directions?key=' + encodeURIComponent(key) + '&origin=' + origin + '&destination=' + dest + (pts.length ? '&waypoints=' + encodeURIComponent(pts.join('|')) : '') + '&mode=driving&language=is&region=is';
    if (leidUrl === url) return;
    leidUrl = url; box._h = null;
    // referrerpolicy á iframe-inu: netlify.toml sendir no-referrer á síðuna, en lykillinn er takmarkaður við referrer.
    box.innerHTML = '<iframe src="' + url + '" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen loading="lazy"></iframe>';
  }

  function raða() {
    if (!erTafla()) { hreinsa(); merkja(); synHreinsa(); setMode(); return; }
    const root = document.querySelector('#view-bilstjori ._bs-root');
    if (!root) return;
    const born = Array.from(root.children);
    const kort = born.find(c => c.querySelector && c.querySelector('#_bs-mapcanvas'));
    const leit = born.find(c => c.querySelector && c.querySelector('input'));
    const haus = born.find(c => c.tagName === 'HEADER');
    // NB: hlutarnir bera ýmist klasa, auðkenni eða hvorugt eftir því hvernig 219
    // teiknar þá (mælt: `_bs-list` er AUÐKENNI, og í einni teikningu báru prog/vakt
    // engan klasa). Þess vegna er leitað í þessari röð og loks eftir innihaldi.
    const prog = born.find(c => c.classList.contains('_bs-prog2')) ||
      born.find(c => /kláruð/.test(c.textContent || '') && c !== haus);
    const vakt = born.find(c => c.classList.contains('_bs-vakt')) ||
      born.find(c => /DAGURINN Í DAG/i.test(c.textContent || '') && (c.textContent || '').length < 120);
    const listi = born.find(c => c.id === '_bs-list' || c.classList.contains('_bs-list'));
    const dokk = born.find(c => c.classList.contains('dock')) ||
      born.find(c => /Keyra leið/.test(c.textContent || ''));
    // Síuhnapparnir: blokkin með „Dagsins verk" sem er hvorki leit né kort.
    const siur = born.find(c => c !== leit && c !== kort && /Dagsins verk|Akstur/.test(c.textContent || '') && !c.classList.contains('_bs-list'));
    if (!kort || !listi) return;
    try { manudur(); } catch (e) { console.warn('[396] manudur', e); }
    try { leidKort(); } catch (e) { console.warn('[396] leið', e); }

    const set = (el, col, row, svaedi) => {
      if (!el) return;
      // 26.09.2026: skrifa aðeins breytingar — raða() keyrir nú við hverja teikningu.
      if (el.style.getPropertyValue('grid-column') !== col) el.style.setProperty('grid-column', col, 'important');
      if (el.style.getPropertyValue('grid-row') !== row) el.style.setProperty('grid-row', row, 'important');
      if (svaedi && el.dataset.bsSvaedi !== svaedi) el.dataset.bsSvaedi = svaedi;
    };
    // 27.11.2026 (Agnar: „þarf driverinn að fá gott app sem virkar í landscape mode í tablet“). Mælt í hermi á
    // 1112×834 og 1280×720: haus, framvinda, leit, þrjár síuraðir og dagstölur tóku ~480 px ofan við listann, svo
    // EITT stopp sást (á 720 px ekki einu sinni heilt), og „Keyra leið dagsins“ lá sem föst rönd neðst yfir lista
    // og korti, undir „Spyrja sérfræðing“ og Vinnutölvu-merkinu. Nú: framvinda | Keyra í röð 2, leit | síur í röð 3
    // (síurnar ein lárétt röð yfir kortinu), og listinn skrunar einn (rótin er jafn há og skjárinn).
    set(haus, '1 / 3', '1', 'haus');
    set(prog, '1', '2', 'prog');
    set(dokk, '2', '2', 'keyra');
    set(leit, '1', '3', 'leit');
    set(siur, '2', '3', 'siur');
    // 07.12.2026 (Agnar: „collapse the map svo það sjáist betur á spjöldin"): þegar kortið er falið (.bs-mapoff,
    // sett af 219) spannar stoppalistinn báða dálkana svo spjöldin fái fulla breidd; stýringarnar sitja áfram efst.
    const rot = document.getElementById('_bs-root');
    const mapoff = !!(rot && rot.classList.contains('bs-mapoff'));
    // Dagstölurnar (mánaðarstrimill + nafnarofi) fara UPP Í HAUSINN þegar breiddin leyfir (≥1100 px): reitir í grid mega
    // skarast, og hausinn er auður milli titils og takkanna. Sparar ~105 px ofan við listann. Mjórri skjár (t.d. 1024):
    // eigin röð ofan við listann eins og áður.
    const ihaus = innerWidth >= 1100;
    set(vakt, ihaus ? '1 / 3' : '1', ihaus ? '1' : '4', ihaus ? 'vakt-haus' : 'vakt');
    set(listi, mapoff ? '1 / -1' : '1', '5', 'listi');
    set(kort, '2', '4 / 6', 'kort');   // falið af 219 (#_bs-mapwrap display:none) þegar mapoff
    merkja();
    try { synRofi(leit); myndir(); } catch (e) { console.warn('[396] sýn', e); }
  }

  /* html.bs-spjald = Bílstjóri er sýnin sem er opin, á ≥900 px. Fljótandi „Spyrja sérfræðing“ (494, fastur neðst til
   * vinstri) lá ofan á stoppalistanum; með klasanum færist hann yfir kortið. Klasi á <html>, ekki :has() (audit-kyrrd). */
  function merkja() {
    const v = document.getElementById('view-bilstjori');
    const a = !!(v && v.classList.contains('active') && erTafla());
    const h = document.documentElement;
    if (h.classList.contains('bs-spjald') !== a) h.classList.toggle('bs-spjald', a);
  }

  function hreinsa() {
    const root = document.querySelector('#view-bilstjori ._bs-root');
    if (!root) return;
    Array.from(root.children).forEach(c => {
      if (c.style.getPropertyValue('grid-column')) c.style.removeProperty('grid-column');
      if (c.style.getPropertyValue('grid-row')) c.style.removeProperty('grid-row');
      if ('bsSvaedi' in c.dataset) delete c.dataset.bsSvaedi;
    });
  }

  // Leaflet mælir hæðina sína þegar kortið er búið til; nýja hæðin kemur úr
  // stílblaði og kveikir engan atburð sjálf. Einn resize-púls dugar — Leaflet
  // hlustar á window.resize og kallar invalidateSize() sjálft.
  let t = null;
  function puls() {
    clearTimeout(t);
    t = setTimeout(() => {
      try { raða(); } catch (e) { console.warn('[396] raða', e); }
      try { window.dispatchEvent(new Event('resize')); } catch (_) {}
    }, 260);
  }

  function start() {
    inject();
    const v = document.getElementById('view-bilstjori');
    if (!v) { setTimeout(start, 1200); return; }
    puls();
    // 26.09.2026 (hopp-yfirferð): raða() beið 260 ms eftir hverja teikningu 219 og á meðan
    // málaðist listinn í EINUM dálki (framvindan 206 px há) → allt hoppaði þegar reitirnir komu.
    // Nú raðað í sama örverki og teikningin (upprunalegi MO, fyrir málun); resize-púlsinn bíður áfram.
    const MO = window.__NativeMutationObserver || MutationObserver;
    new MO(ms => {
      for (const m of ms) {
        if (m.type === 'childList' && m.addedNodes.length) {
          try { raða(); } catch (e) { console.warn('[396] raða', e); }
          puls(); return;
        }
      }
    }).observe(v, { childList: true, subtree: true });
    addEventListener('hashchange', puls);
    // 27.11.2026: mánaðarflísarnar sía listann (ýtt aftur → Dagsins verk), og rofinn Listi | Myndir skiptir um sýn.
    document.addEventListener('click', e => {
      const t = e.target && e.target.closest ? e.target : null;
      if (!t) return;
      const m = t.closest('#_bs-manudur [data-bs-man]');
      if (m && window.BsListi && BsListi.velja) { const k = 'm_' + m.dataset.bsMan; BsListi.velja(BsListi.seg() === k ? 'today' : k); return; }
      const s = t.closest('#_bs-syn [data-bs-syn]');
      if (s) {
        if (synNu() !== s.dataset.bsSyn) { try { if (window.Vidmot && Vidmot.setja) Vidmot.setja(SYN_V, s.dataset.bsSyn); } catch (_) {} }
        try { raða(); } catch (_) {}
        puls();
      }
    });
    // Sýnin fær/missir .active við skipti — þá fylgir html.bs-spjald strax (annars sæti „Spyrja sérfræðing“ færður á næstu síðu).
    new MO(() => { try { merkja(); } catch (_) {} }).observe(v, { attributes: true, attributeFilter: ['class'] });
    // Fyrirtækjaspjaldið (._bs-sheet) fær .in þegar það rennur inn — þá fær sýnin _spjald-opid og kortið víkur.
    const spjaldVakt = () => {
      const inn = !!document.querySelector('._bs-sheet.in');
      if (v.classList.contains('_spjald-opid') !== inn) v.classList.toggle('_spjald-opid', inn);
      const h = document.documentElement;   // 27.11.2026: líka á <html>, því „Spyrja sérfræðing“ (494) býr utan sýnarinnar
      if (h.classList.contains('bs-fyrirtaeki-opid') !== inn) h.classList.toggle('bs-fyrirtaeki-opid', inn);
    };
    new MO(ms => { for (const m of ms) { if (m.target.classList && m.target.classList.contains('_bs-sheet')) { spjaldVakt(); return; } } }).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
    spjaldVakt();
    // Agnar 07.10: „að það kannski skiptist þegar maður ýtir á Keyra leið dagsins“ — á spjaldtölvu með lykil
    // skiptir takkinn kortdálknum yfir í Google-leiðina í stað þess að opna nýjan flipa. Án lykils, eða í síma,
    // gerir 219 sitt (Google Maps-appið). Leiðin sjálf hefur „Opna í Google Maps“ í horninu fyrir lifandi leiðsögn.
    document.addEventListener('click', e => {
      const b = e.target.closest('#_bs-drive'); if (!b || innerWidth < 900) return;
      if (!(window.GOOGLE_MAPS_EMBED_KEY || '').trim()) return;
      e.stopImmediatePropagation(); e.preventDefault();
      leidHam = true; leidUrl = '';
      if (!stads && navigator.geolocation) navigator.geolocation.getCurrentPosition(pos => { stads = { lat: pos.coords.latitude, lng: pos.coords.longitude }; leidUrl = ''; leidKort(); }, () => {}, { maximumAge: 120000, timeout: 6000 });
      leidKort();
      const kort = document.querySelector('#view-bilstjori ._bs-root .map'); if (kort && kort.scrollIntoView) kort.scrollIntoView({ block: 'nearest' });
    }, true);
  }

  // 09.12.2026: útlit fylgir viewmode — endurmeta þegar notandinn skiptir um sýn (Sími/Tafla/Skjár eða pin í 219).
  document.addEventListener('slokk-viewmode', () => { try { setMode(); puls(); } catch (_) {} });
  window.addEventListener('resize', () => { try { setMode(); } catch (_) {} });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 1000));
  else setTimeout(start, 1000);

  console.log('[396] Bílstjóri á spjaldtölvu');
})();
/* === END BÍLSTJÓRI Á SPJALDTÖLVU === */
