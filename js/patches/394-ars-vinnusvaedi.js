/* === ÁRSSKOÐUN: VINNUSVÆÐI — STRIMILL, SÍUSTIKA, BIL (394) — 22.09.2026 ===
 *
 * Hönnunin sem Agnar samþykkti (https://claude.ai/artifact/KbvQMth5FzXN5vQHdj86k1),
 * í húsalitunum. 393 sá um málminn á töflunni; hér koma hlutarnir sem eru MEIRA en stíll:
 *
 *   1. Mánaðastrimill — súlur í stað flísa, hæðin = fjöldi staða, mánuðurinn sem stendur
 *      yfir í gulli. Segir á augabragði hvar álagið liggur á árinu.
 *   2. Síustikan úr hönnuninni — ein silfurstika með sex daglegu síunum (virk = málmur),
 *      „Fleiri síur" með hinum níu, og virkar aukasíur sem stálflísar með ✕.
 *   3. Hlutahaus „Staðirnir" og þétt bil — kortatakkinn og póstnúmera-sían deila línu.
 *
 * 153 ER EKKI SNERT (vörðuð lína). Þetta er hjúpur: hann LES flísarnar sem 153 teiknar og
 * SMELLIR á þær — engin sía, ekkert ástand og engin gögn eru afrituð hingað. Þess vegna
 * helst hegðunin nákvæmlega eins og áður, líka þegar 153 breytist.
 *
 * ENGIN BLIKK (Agnar 22.09: „og ekkert blikk"). Fyrsta útgáfan faldi upprunalegu raðirnar
 * EFTIR að hún hafði teiknað sínar eigin — og þar sem 153 endurteiknar sýnina við hverja
 * síubreytingu sást gamla flísaröðin í ~260 ms í hvert sinn áður en strimillinn tók við.
 * Nú fela stílarnir raðirnar STRAX, en aðeins þegar `<html data-arsm="1">` stendur, og það
 * merki er sett við FYRSTU heppnuðu smíði og tekið af ef smíðin fellur. Falli hjúpurinn
 * út birtast því upprunalegu raðirnar aftur óbreyttar — aldrei síðulaus sía.
 */
(() => {
  if (window.__arsVinnusvaediInstalled) return;
  window.__arsVinnusvaediInstalled = true;

  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif';
  const DISPLAY = '"Playfair Display",Georgia,serif';
  const METAL = 'radial-gradient(90% 80% at 12% 0%,rgba(148,163,184,.16) 0%,rgba(15,23,42,0) 60%),radial-gradient(70% 70% at 92% 100%,rgba(59,130,246,.08) 0%,transparent 65%),linear-gradient(180deg,#121621 0%,#0b0e15 58%,#080a0f 100%)';
  const STRIPE = 'repeating-linear-gradient(108deg,rgba(255,255,255,.05) 0 1px,transparent 1px 5px),';
  const SILVER = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
  const STEELBAR = 'linear-gradient(180deg,#e2e6ec 0%,#8f98a8 40%,#555d6b 60%,#737c8b 100%)';
  const GOLDBAR = 'linear-gradient(180deg,#ffe9b0 0%,#d3ab4e 40%,#7a5608 60%,#a67f22 100%)';
  const AMBERBAR = 'linear-gradient(180deg,#ffe0a0 0%,#e0a93e 40%,#935f0d 60%,#b27b1c 100%)';
  const REDBAR = 'linear-gradient(180deg,#ff9d95 0%,#e25555 40%,#971515 60%,#b52020 100%)';
  // Daufi stálliturinn — sami málmur og STEELBAR, lægri birta. Notaður á súlu sem á
  // ekki að líta út fyrir að vera valin (Gleymt-súlan í mánaðastrimlinum).
  const DIMBAR = 'linear-gradient(180deg,#a8aeb9 0%,#6b7381 40%,#3c424d 60%,#525a67 100%)';
  const RED = 'linear-gradient(145deg,#0d0102 0%,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102 100%)';

  // Síurnar sem eru notaðar daglega standa í stikunni; hinar fara í hólfið.
  // (Heitin koma úr 153: „Allt", „✅ Búið 2026 355", „⏳ Eftir 158", „🗓️ Eftir 2026 270", …)
  // Borðið sýnir NÁKVÆMLEGA sex: Allt · Búið 2026 · Eftir 2026 · Í vinnslu · Aksturslisti · Nýtt.
  // (Stakt „⏳ Eftir" — öll ár — fer með hinum í hólfið.)
  // 23.09.2026 (Agnar: „mátt setja nýtt við hliðina á Aksturslisti"): röðin hér ræður
  // röðinni í stikunni — ekki röðin á flögunum í 153 — því „🆕 Nýtt" stendur þar framar
  // en Aksturslisti og hefði annars lent á undan honum.
  // 27.09.2026: „Á eftir áætlun" við hliðina á Eftir 2026 (liðinn mánuður, óbúið, ekki hafið).
  const ADAL = [/^allt$/i, /búið/i, /eftir\s*20/i, /eftir áætlun/i, /í vinnslu/i, /aksturslisti/i, /nýtt/i];

  function css() {
    const V = 'html body #view-arsskodun ';
    // TVÖFALDUR ID VILJANDI: 153 skrifar sjálft `#view-arsskodun#view-arsskodun …
    // {display:flex!important}` (lína ~3434) og sá selector er sterkari en `html body
    // #view-arsskodun …`. Mælt 22.09: gamla mánaðaröðin stóð eftir undir strimlinum
    // þangað til ID-ið var tvöfaldað hér líka.
    const W = 'html body #view-arsskodun#view-arsskodun ';
    const F = 'html[data-arsm="1"] body #view-arsskodun#view-arsskodun ';
    return [
      // ── Upprunalegu raðirnar víkja UM LEIÐ og hjúpurinn er virkur ──────────
      // Agnar 24.09: húsatáknið við titilinn blikkaði við hleðslu — haus() fól það með JS ~1,3 s eftir render. Falið strax með CSS
      // (W, ekki F: líka áður en hjúpurinn merkir sig). 153 á reitinn: fyrsta barn vinstri hópsins í efstu röðinni, 38×38 — stílstrengurinn endurraðast (bil) um leið og JS snertir hann, svo aðeins 38px er treyst.
      W + '#ars-main > div > div:first-child > div:first-child > div:first-child[style*="38px"]{display:none!important}',
      F + '._ars-morow{display:none!important}',
      F + '._ars-statusrow{display:none!important}',

      // ── 1 · mánaðastrimill ────────────────────────────────────────────────
      V + '.arsm-strip{display:grid;gap:6px;align-items:end;padding:12px 16px 14px;margin:0 0 10px;border-top:3px solid #555d6b;border-radius:2px;background-image:' + STRIPE + METAL + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 14px 30px -14px rgba(0,0,0,.7)}',
      V + '.arsm-head{grid-column:1/-1;display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:6px}',
      V + '.arsm-head b{font:700 10.5px/1 ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#d3ab4e}',
      V + '.arsm-head span{font:500 11.5px/1.4 ' + MONO + ';color:#aeb6c4}',
      V + '.arsm-head span b{font-size:11.5px;letter-spacing:0;text-transform:none;color:#fff}',
      V + '.arsm-b{display:flex;flex-direction:column;align-items:center;gap:6px;padding:0;border:0;background:transparent;cursor:pointer}',
      V + '.arsm-b i{display:block;width:100%;border-radius:1px;background:' + STEELBAR + ';transition:filter .12s}',
      V + '.arsm-b:hover i{filter:brightness(1.15)}',
      V + '.arsm-b em{font:700 11px/1 ' + MONO + ';font-style:normal;color:#fff}',
      V + '.arsm-b u{font:500 10.5px/1 ' + MONO + ';text-decoration:none;color:#aeb6c4}',
      V + '.arsm-b.is-nu i{background:' + GOLDBAR + ';box-shadow:0 0 16px -4px rgba(211,171,78,.8)}',
      V + '.arsm-b.is-nu em,' + V + '.arsm-b.is-nu u{color:#ffd27a}',
      V + '.arsm-b.is-on i{background:' + REDBAR + ';box-shadow:0 0 16px -4px rgba(226,85,85,.75)}',
      V + '.arsm-b.is-on em,' + V + '.arsm-b.is-on u{color:#ff9d95}',
      V + '.arsm-b.is-all i{background:repeating-linear-gradient(135deg,rgba(255,255,255,.10) 0 3px,rgba(255,255,255,.03) 3px 6px);border:1px solid rgba(255,255,255,.14);box-sizing:border-box}',
      V + '.arsm-b.is-tom i{background:' + AMBERBAR + '}',
      V + '.arsm-b.is-tom em,' + V + '.arsm-b.is-tom u{color:#e0a93e}',
      // Uppsöfnuð skuld (Agnar 23.09: „súla með þá sem var gleymt í fyrra og síðustu
      // 2025, 2024"). Hún er EKKI mánuður ársins, svo hún stendur sér vinstra megin
      // með skilrúmi.
      // 23.09.2026 (Agnar: „mátt kanski setja Gleymt súluna í grátóna lit, ruglingslegt
      // hvort þetta sé valið eða ekki"): hún bar rauðan málm ÓHÁÐ vali — og rautt er
      // einmitt valmerki strimilsins (.is-on), svo hún leit alltaf út fyrir að vera
      // valin. Nú ber hún dekkri stálgráan tón (sami málmur, lægri birta) og verður
      // RAUÐ AÐEINS þegar hún er valin, eins og hver annar mánuður.
      V + '.arsm-b.is-skuld{padding-right:10px;margin-right:6px;border-right:1px solid rgba(255,255,255,.14)}',
      V + '.arsm-b.is-skuld i{background:' + DIMBAR + ';box-shadow:none}',
      V + '.arsm-b.is-skuld em{color:#c9cfdb}',
      V + '.arsm-b.is-skuld u{color:#98a1b0}',
      // Valið trompar — skrifað EFTIR grátóninn svo röðin (jöfn sértækni) ráði.
      V + '.arsm-b.is-skuld.is-on i{background:' + REDBAR + ';box-shadow:0 0 16px -4px rgba(226,85,85,.75)}',
      V + '.arsm-b.is-skuld.is-on em,' + V + '.arsm-b.is-skuld.is-on u{color:#ff9d95}',

      // ── 2 · síustikan ─────────────────────────────────────────────────────
      // Röðin á borðinu: síur · Fleiri síur · LEITIN sem fyllir út í · Bílstjóri.
      // Leitarreiturinn er EKKI færður til í DOM-inu — aðeins `order` — því 153
      // endurteiknar við innslátt og fluttur reitur myndi missa bendilinn.
      F + '._ars-filterstrip{display:flex!important;align-items:center!important;gap:10px!important;flex-wrap:wrap!important;margin:0 0 8px!important}',
      F + '#_ars-search{order:3!important;flex:1 1 220px!important;min-width:180px!important;max-width:none!important}',
      F + '.arsm-seg{order:1}',
      F + '.arsm-more{order:2}',
      F + '#_ars-searchall{order:2}',
      // Kort/Listi-parið fer (Agnar 22.09: „það má taka út hönnunarham og kort/listi“);
      // kortið er opnað með takkanum í hlutahausnum eins og á borðinu.
      F + '._ars-vm{display:none!important}',
      F + '#_ars-pnr-row{display:none!important}',
      // 04.10.2026 (Agnar, S26: „get ekki skrollað filterinn til hliðar"): sjö hólf (731 px) í ~390 px — overflow:hidden
      // klippti „Á eftir…" og það var ekki hægt að ná í rest. Nú lárétt skrun innan hnappaborðsins.
      V + '.arsm-seg{display:flex;height:44px;max-width:100%;border:1px solid rgba(20,24,34,.22);border-radius:3px;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y pinch-zoom;scrollbar-width:none;background:' + SILVER + ';box-shadow:0 6px 16px -12px rgba(0,0,0,.5)}',
      V + '.arsm-seg::-webkit-scrollbar{display:none}',
      V + '.arsm-seg button{flex:0 0 auto}',
      // Merkimiði yfir tölu — eins og á borðinu.
      V + '.arsm-seg button{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:0 17px;border:0;border-left:1px solid rgba(20,24,34,.14);background:transparent;color:#3a4250;font:600 12.5px ' + SANS + ';line-height:1.15;white-space:nowrap;cursor:pointer}',
      V + '.arsm-seg button:first-child{border-left:0}',
      V + '.arsm-seg button:hover{background:rgba(20,24,34,.06)}',
      V + '.arsm-seg button span{font:700 11.5px ' + MONO + ';color:#6b7483}',
      V + '.arsm-seg button.is-on{background-image:' + STRIPE + METAL + ';color:#fff;font-weight:700;text-shadow:0 1px 1px rgba(0,0,0,.5)}',
      V + '.arsm-seg button.is-on:hover{background-image:' + STRIPE + METAL + '}',
      V + '.arsm-seg button.is-on span{color:rgba(255,255,255,.78)}',
      V + '.arsm-more{position:relative;display:inline-flex}',
      V + '.arsm-more>button{height:44px;display:inline-flex;align-items:center;gap:8px;padding:0 13px;border:1px solid rgba(20,24,34,.16);border-radius:3px;background:' + SILVER + ';color:#3a4250;font:600 12.5px ' + SANS + ';cursor:pointer}',
      V + '.arsm-more>button b{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:2px;background:' + RED + ';color:#fff;font:700 10px ' + MONO + '}',
      V + '.arsm-menu{position:absolute;top:42px;left:0;z-index:60;width:264px;box-sizing:border-box;display:flex;flex-direction:column;gap:2px;padding:6px;background:#fff;border:1px solid rgba(20,24,34,.14);border-radius:3px;box-shadow:0 18px 40px -12px rgba(10,14,22,.5)}',
      V + '.arsm-menu[hidden]{display:none}',
      V + '.arsm-menu button{display:flex;align-items:center;gap:9px;height:34px;padding:0 9px;border:0;border-radius:2px;background:transparent;color:#1f2530;font:500 13px ' + SANS + ';text-align:left;cursor:pointer}',
      V + '.arsm-menu button:hover{background:#f1f4f8}',
      V + '.arsm-menu button.is-on{background-image:' + RED + ';color:#fff}',
      V + '.arsm-menu button span{margin-left:auto;font:700 11px ' + MONO + ';color:#6b7483}',
      V + '.arsm-menu button.is-on span{color:#ffd8d4}',
      // clear:right — Bílstjóri flýtur til hægri og lagðist ella OFAN á þessa röð.
      V + '.arsm-tags{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px;clear:right}',
      V + '.arsm-tags>i{font:700 10.5px/1 ' + MONO + ';font-style:normal;letter-spacing:.14em;text-transform:uppercase;color:#1f2530}',
      V + '.arsm-tag{display:inline-flex;align-items:center;gap:7px;height:28px;padding:0 10px 0 0;border:1px solid rgba(20,24,34,.16);border-radius:3px;background:' + SILVER + ';color:#3a4250;font:600 11.5px ' + SANS + ';overflow:hidden;cursor:pointer}',
      V + '.arsm-tag i{width:4px;align-self:stretch;background:' + REDBAR + '}',
      V + '.arsm-tag b{font:700 11px ' + MONO + ';color:#6b7483}',
      V + '.arsm-tag u{text-decoration:none;color:#8a93a3;margin-left:2px}',
      // leitarreiturinn í sama takti og stikan (153 gefur honum 8px hæð minna)
      W + '#_ars-search{height:44px!important;box-sizing:border-box!important;max-width:none!important;border-radius:3px!important;background:#eef1f6!important;border:1px solid rgba(20,24,34,.18)!important;box-shadow:inset 0 2px 5px rgba(0,0,0,.14)!important}',

      // ── Hetjuspjaldið: skiptistikan og skýringin af borðinu ───────────────
      V + '.arsm-herobar{display:flex;gap:3px;height:8px;margin:4px 0 2px}',
      V + '.arsm-herobar span{flex-basis:0;border-radius:2px}',
      V + '.arsm-heroleg{display:flex;flex-wrap:wrap;gap:6px 26px;font:500 12px ' + MONO + ';color:#d5dbe6;margin-top:2px}',
      V + '.arsm-heroleg em{display:inline-flex;align-items:center;gap:8px;font-style:normal}',
      V + '.arsm-heroleg i{width:9px;height:9px;border-radius:1px;display:block}',
      V + '.arsm-heroleg b{color:#fff}',
      V + '.arsm-raun{display:inline-flex;align-items:center;height:18px;padding:0 6px;margin-left:auto;border:1px solid #3a3d44;border-radius:2px;font:500 10px ' + MONO + ';color:#aeb6c4;white-space:nowrap}',
      V + '.bstal-hero .arsm-mkr{font-family:' + SANS + '!important;font-size:18px!important;font-weight:700!important;color:#aeb6c4!important;letter-spacing:0!important}',
      // Tölur síanna bera lit síunnar, eins og á borðinu.
      V + '.arsm-seg button[data-lit="graent"] span{color:#0b6b3a}',
      V + '.arsm-seg button[data-lit="gult"] span{color:#845400}',
      V + '.arsm-seg button[data-lit="rautt"] span{color:#b52020}',

      // ── Kortið: málmhaus eins og á borðinu ────────────────────────────────
      // 24.09.2026 (hopp): þriðja línan í hetjuspjaldinu („þar af 18,6M búið · 123 raunreiknuð") er TÓM í snapshot-teikningunni
      // og fyllist með fersku gögnunum ~4 s síðar → spjaldið hækkaði um 27 px og allt fyrir neðan færðist (mælt lifandi,
      // layout-shift 0,37). Plássið er frátekið frá fyrsta ramma.
      // Línan er FALIN með inline display:none!important þar til ferska sóknin staðfestir töluna (153) — min-height á henni dugar
      // því ekki. Plássið er tekið frá á súlunni sem kemur næst á eftir (okkar eigin .arsm-herobar): 17 px lína + 10 px bil + 4 px eigin margin súlunnar (mælt lifandi: 183 → 187 með 27 px).
      W + '.bstal-hero > div:nth-child(3){min-height:17px}',
      W + '.bstal-hero > div:nth-child(3)[style*="none"] + .arsm-herobar{margin-top:31px}',
      W + '#_arsmap-panel{border-radius:2px!important;border:1px solid #23262c!important;box-shadow:0 14px 30px -14px rgba(0,0,0,.7)!important;margin-bottom:10px!important}',
      V + '.arsm-korthaus{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;background-image:' + STRIPE + METAL + '}',
      V + '.arsm-korthaus .arsm-kh-v{display:flex;align-items:center;gap:10px;min-width:0}',
      V + '.arsm-korthaus b{font:700 10.5px/1 ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#eef1f4}',
      V + '.arsm-korthaus small{font:500 11px/1.4 ' + MONO + ';color:#aeb6c4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      V + '.arsm-korthaus .arsm-led{width:7px;height:7px;border-radius:50%;background:#3cc47c;box-shadow:0 0 8px #3cc47c;flex:none}',
      V + '.arsm-korthaus .arsm-leg{display:inline-flex;align-items:center;gap:6px;font:500 11px ' + MONO + ';color:#d5dbe6;white-space:nowrap}',
      V + '.arsm-korthaus .arsm-leg i{width:6px;height:6px;border-radius:50%;display:block}',
      // Gullþemað málar alla takka; hér þarf tvöfaldað auðkenni OG background-image
      // til að fá hreinan útlínutakka eins og á borðinu (mælt: gull sló í gegn).
      W + '.arsm-korthaus button{height:30px!important;padding:0 11px!important;border:1px solid #3a3d44!important;border-radius:3px!important;background:transparent!important;background-image:none!important;box-shadow:none!important;color:#eef1f4!important;text-shadow:none!important;font:600 12px ' + SANS + '!important;margin:0!important;cursor:pointer}',

      // ── Ferðanótan: tvöfaldur dálkur og þrjár línur ──────────────────────
      // Agnar 23.09: „tvöfaldan breiddina á column f ferðanótu. Og leyft texta
      // að ná þrem línum." Dálkurinn var 118 px og nótan sást sem „hann fó…".
      // Bæði colgroup OG reitinn: taflan er í auto-layout og skar dálkinn í 170 px
      // þótt <col> segði 236 (mælt 23.09) — min-width á reitnum heldur honum.
      W + 'table.data-table colgroup col:nth-child(3){width:236px!important}',
      W + '._ars-notacell{position:relative!important;vertical-align:middle!important;overflow:hidden!important;min-width:236px!important;width:236px!important;padding:4px 6px!important}',
      W + 'table.data-table thead th:nth-child(3){min-width:236px!important}',
      // Agnar 23.09: „láta töfluna ná alveg út í enda" — dálkarnir eru fastir í
      // <colgroup> og summan þeirra (~1550 px) er minni en borðið á breiðum skjá,
      // svo taflan endaði með auðu svæði hægra megin. Taflan fyllir nú breiddina og
      // síðasti dálkurinn (⋯) tekur afganginn.
      W + 'table.data-table{width:100%!important;min-width:100%!important}',
      W + 'table.data-table colgroup col:last-child{width:auto!important}',
      // 23.09.2026 (hopp og skopp): #ars-main ER skrunstikan (overflow-y:auto, mælt
      // 4.705/814 px). Vafrinn „akkerar" skrunið sjálfkrafa þegar innihald ofan við
      // útsýnið breytir hæð — og 187/267 sprauta inn dálkum eftir hverja teikningu, svo
      // listinn skreið til undir fingrinum. `overflow-anchor:none` slekkur á akkerinu;
      // 153 setur stöðuna sjálft á sinn stað og er eina heimildin um hana.
      'html body #view-arsskodun,' + V + '#ars-main,' + V + '._ars-tblscroll,' + V + '.data-table-wrap{overflow-anchor:none}',
      // Lesa-lagið: textinn er sýndur í eigin lagi OFAN Á reitnum — `input` getur
      // ekki brotið línur — svo reiturinn sjálfur (og öll vistun 153) er ósnertur
      // og birtist um leið og smellt er í hann.
      //
      // 23.09.2026 — ÞRJÁR LÍNUR RÁKUST Á STRIKIÐ. Agnar: „minnkað aðeins styrkleikann
      // í línunum, finnst það eitthvað vera að trufla eða fara yfir stafina, ekki alveg
      // nógu skýrt" — og í sömu andrá „cut the 3 rows into only 2 rows". Þetta er EIN
      // rót, ekki tvær: þrjár línur á 11,5px/1.35 = 46,5px + 10px stoppun fylla 52px
      // reitinn út í jaðar, svo neðsta línan sest ofan í punktastrikið undir reitnum.
      // Tvær línur skilja eftir loft og strikið hættir að skera textann.
      // `inset:3px 4px` negldi BÆÐI topp og botn, svo lagið fékk fasta hæð af sellunni og
      // -webkit-line-clamp komst aldrei að: mælt 23.09 skiluðu sellur ÞREMUR og FJÓRUM
      // línum þótt klemman stæði á 2, og neðsta línan lenti 2px NEÐAN við punktastrikið.
      // Klemman ræður aðeins hæð sem er innihaldsdrifin — botninn verður að vera auto.
      // Textinn liggur í venjulegu flæði og er klipptur við þrjár línur — hann
      // getur því ekki flætt yfir næstu röð (mælt 23.09: absolút lag hékk út úr
      // reitnum og tvær nótur runnu saman á skjánum).
      V + '._ars-nota3{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;font:500 11.5px/1.35 ' + SANS + ';color:#2b313c;white-space:normal;word-break:break-word;cursor:text;min-height:15px}',
      // Reiturinn sjálfur er ósýnilegur ofan á textanum þar til smellt er í hann.
      // Engin gullrönd (Agnar 23.09: „taka kannski bara burtu þessa rönd").
      /* 21.10.2026 — Agnar: „The text goes missing when I apply filter í vinnslu."
       *
       * Reiturinn er gegnsær og `._ars-nota3` ber textann. Það er rétt hönnun —
       * en hún hvílir á því að yfirlagið SÉ til. Sé það ekki (taflan endurteiknuð
       * og `notur()` ekki búið að keyra, eða hún stöðvaðist) verður dálkurinn
       * auður: raðir MEÐ nótu sýna ekkert, raðir ÁN nótu sýna „···" því
       * staðgengilstextinn hefur sinn eigin lit. Nákvæmlega það sést á skjáskoti
       * Agnars — Aspafell, Jarðboranir, Bílabúð Benna og Álfaborg auð (allar með
       * nótu), Iðnó og Tjarnarból með „···" (báðar án nótu).
       *
       * Gegnsæið er því bundið við `._ars-nota-lag`, sem `notur()` setur um leið
       * og það býr lagið til. Vanti lagið sýnir reiturinn sinn eigin texta —
       * dálkurinn getur ekki orðið auður. Venjulega leiðin er óbreytt. */
      W + '._ars-notacell._ars-nota-lag ._ars-plannote{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;min-height:0!important;margin:0!important;padding:4px 6px!important;border:0!important;background:transparent!important;color:transparent!important;caret-color:#1f2530;box-shadow:none!important}',
      W + '._ars-notacell.arsm-ritar ._ars-plannote{background:#fff!important;color:#1f2530!important;border:1px solid #b8912f!important;z-index:3!important}',
      V + '._ars-notacell.arsm-ritar ._ars-nota3{visibility:hidden}',

      // ── 3 · hlutahaus og bilið ────────────────────────────────────────────
      V + '.arsm-sec{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:2px 2px 8px}',
      V + '.arsm-sec h2{margin:0;font:800 24px/1.1 ' + DISPLAY + ';letter-spacing:-.02em;color:#11141c}',
      V + '.arsm-sec span{font:500 11.5px/1.4 ' + MONO + ';color:#2b313c}',
      // Agnar 22.09 („allt of mikið bil"): kortatakkinn og póstnúmera-sían voru tvær
      // næstum tómar raðir hvor undir annarri, 90 px af engu milli strimils og töflu.
      // Takkinn flýtur nú til hægri svo raðirnar deila einni línu.
      // NB: hvort tveggja er AUÐKENNI í 153 (`id="_arsmap-wrapper"`, `id="_ars-pnr-row"`),
      // ekki klasi — punktaútgáfan hitti ekkert og bilið stóð óbreytt.
      // Agnar 22.09 („allt of mikið bil"): kortatakkinn og póstnúmera-sían voru tvær
      // næstum tómar raðir, 90 px af engu milli strimils og töflu. Takkarnir sitja nú
      // í hlutahausnum (eins og „Númer ▾ · Raða ▾" á borðinu) og raðirnar hverfa.
      F + '#_arsmap-wrapper{margin:0!important}',
      V + '.arsm-sec .arsm-verkf{display:flex;align-items:center;gap:8px;margin-left:auto}',
      V + '.arsm-sec .arsm-verkf>*{margin:0!important}',
    ].join('\n');
  }

  function injectCss() {
    if (document.getElementById('_arsv-css')) return;
    const st = document.createElement('style');
    st.id = '_arsv-css';
    st.textContent = '@media (min-width: 901px){\n' + css() + '\n}';
    (document.head || document.documentElement).appendChild(st);
    // Playfair 800 og Mono 700 eru ekki í index.html — án þeirra falsar vafrinn þykktina og letrið verður loðið (deilt með 418)
    if (!document.getElementById('_bstal-c-font')) {
      const fl = document.createElement('link'); fl.id = '_bstal-c-font'; fl.rel = 'stylesheet';
      fl.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&family=Playfair+Display:wght@700;800&display=swap';
      (document.head || document.documentElement).appendChild(fl);
    }
  }

  const talaAf = el => {
    const m = String(el.textContent || '').match(/(\d[\d.]*)\s*$/);
    return m ? +m[1].replace(/\./g, '') : 0;
  };
  const heitiAf = el => String(el.textContent || '').replace(/\s*\d[\d.]*\s*$/, '').trim();
  // Borðið er án tákna í síum og skýringum (Agnar strikaði þau út 22.09).
  const anTakna = s => String(s || '').replace(/^[^\p{L}\p{N}]+/u, '').trim();
  const erVirk = el => (el.getAttribute('style') || '').indexOf('--brand') !== -1;
  const merkja = on => { document.documentElement.setAttribute('data-arsm', on ? '1' : '0'); };

  /* Takkar sem við FÆRUM (Bílstjóri, Númer, Sýna kort) eiga aðra eigendur — 153 og
   * 317/318. Fyrsta útgáfan fjarlægði einfaldlega sína eigin gáma við endurbyggingu
   * og tók þá með sér: „📍 Númer" og „🗺️ Sýna kort" HURFU af síðunni og komu ekki
   * aftur fyrr en við næstu heilu hleðslu (mælt 22.09). Þess vegna man þessi vörpun
   * hvar hver takki á heima og skilar honum þangað áður en gámur er fjarlægður. */
  const HEIM = new WeakMap();
  function faera(node, gamur) {
    if (!node || !gamur) return null;
    if (!HEIM.has(node)) HEIM.set(node, node.parentElement);
    node.style.removeProperty('display');      // gæti hafa verið lagður til hliðar falinn
    gamur.appendChild(node);
    return node;
  }
  /* Gullþema hússins málar ALLA takka og vinnur stílblaðið hér (mælt: „Fela kort"
   * kom gullinn inni í málmhausnum þrátt fyrir !important og tvöfaldað auðkenni).
   * Þess vegna er takkinn klæddur inline meðan hann stendur í hausnum — og afklæddur
   * aftur um leið og hann fer heim, svo hann beri sitt venjulega útlit þar. */
  const KLADI = {
    background: 'transparent', 'background-image': 'none', 'box-shadow': 'none',
    border: '1px solid #3a3d44', color: '#eef1f4', 'text-shadow': 'none',
    'border-radius': '3px', height: '30px', padding: '0 11px', margin: '0'
  };
  function klaeda(node) {
    if (!node) return;
    Object.keys(KLADI).forEach(k => node.style.setProperty(k, KLADI[k], 'important'));
    node.dataset.arsmKladi = '1';
  }
  function afklaeda(node) {
    if (!node || !node.dataset.arsmKladi) return;
    Object.keys(KLADI).forEach(k => node.style.removeProperty(k));
    delete node.dataset.arsmKladi;
  }

  function heimskila(gamur) {
    if (!gamur) return;
    const vara = document.querySelector('#view-arsskodun #ars-main');
    Array.from(gamur.children).forEach(afklaeda);
    Array.from(gamur.children).forEach(ch => {
      const heim = HEIM.get(ch);
      // Sé heimilið horfið (153 endurteiknaði) er takkinn samt EKKI látinn fylgja
      // gámnum í ruslið — hann er lagður í sýnina svo næsta smíði finni hann aftur.
      if (heim && heim.isConnected) heim.appendChild(ch);
      // …nema ferskur tvíburi með sama auðkenni sé þegar til (153 teiknaði nýjan) —
      // þá er þessi úreltur og fer. Annars söfnuðust faldir „📍 Númer" í sýnina.
      else if (ch.id && document.querySelectorAll('[id="' + ch.id + '"]').length > 1) ch.remove();
      else if (vara) { ch.style.setProperty('display', 'none', 'important'); vara.appendChild(ch); }
    });
  }

  // ── 1 · mánaðastrimill ────────────────────────────────────────────────────
  function strimill(root) {
    const row = root.querySelector('._ars-morow');
    if (!row) return;
    const gomul = root.querySelector('.arsm-strip');
    // Merkið eitt dugar ekki sem „þegar smíðað": eftir ferð niður í símabreidd er
    // röðin enn merkt en strimillinn farinn, og þá stæði síðan mánaðarlaus.
    if (gomul && row.dataset.arsm === 'falid') return;
    const chips = Array.from(row.querySelectorAll('._ars-mo'));
    if (chips.length < 6) return;                     // ekki það sem við héldum — snertum ekkert
    if (gomul) gomul.remove();

    const tolur = chips.map(talaAf);
    // Kvarðinn nær yfir MÁNUÐINA eina og byrjar á lægsta mánuðinum, ekki á núlli:
    // 36 á móti 76 lítur eins út frá núlli, og þá segir strimillinn ekkert.
    const manTolur = tolur.slice(1, -1).filter(n => n > 0);
    const lagst = manTolur.length ? Math.min.apply(null, manTolur) : 0;
    const haest = manTolur.length ? Math.max.apply(null, manTolur) : 1;
    const bil = Math.max(1, haest - lagst);
    const manSum = tolur.slice(1, -1).reduce((a, b) => a + b, 0);
    const anMan = tolur[tolur.length - 1] || 0;

    const strip = document.createElement('div');
    strip.className = 'arsm-strip';
    strip.style.gridTemplateColumns = 'repeat(' + chips.length + ',minmax(0,1fr))';
    const haus = document.createElement('div');
    haus.className = 'arsm-head';
    const nuHeiti = ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des'][new Date().getMonth()];
    const hb = document.createElement('b');
    hb.textContent = 'Skoðunarmánuður · ' + new Date().getFullYear();
    const hs = document.createElement('span');
    haus.appendChild(hb); haus.appendChild(hs);
    strip.appendChild(haus);

    chips.forEach((c, i) => {
      const n = tolur[i];
      const heiti = heitiAf(c);
      const erAllir = /allir/i.test(heiti);
      const erTom = /án mánaðar/i.test(heiti);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'arsm-b' + (erAllir ? ' is-all' : '') + (erTom ? ' is-tom' : '') +
        (c.getAttribute('aria-pressed') === 'true' ? ' is-on' : '') +
        (!erAllir && !erTom && heiti.toLowerCase().slice(0, 3) === nuHeiti.slice(0, 3) ? ' is-nu' : '');
      b.title = heiti + (n ? ' — ' + n + ' staðir' : '');
      // Klemmt við 58: „Án mánaðar" er utan kvarðans og getur annars orðið margfalt
      // hærri en strimillinn — mælt 236 px þegar sían „Engin tæki" skildi eftir 16
      // án mánaðar á móti 4 í hæsta mánuði.
      const h = erAllir ? 58 : (n ? Math.min(58, Math.max(12, Math.round(16 + ((n - lagst) / bil) * 44))) : 6);
      b.innerHTML = '<i style="height:' + h + 'px"></i><em></em><u></u>';
      b.querySelector('em').textContent = erTom ? 'Án mán.' : heiti;
      b.querySelector('u').textContent = n ? String(n) : (erAllir ? String(manSum + anMan) : '0');
      b.addEventListener('click', () => c.click());        // 153 á síuna — við smellum bara
      strip.appendChild(b);
    });

    const nuChip = chips.find(c => heitiAf(c).toLowerCase().slice(0, 3) === nuHeiti.slice(0, 3));
    hs.textContent = manSum + ' með mánuð · ' + anMan + ' án mánaðar';
    if (nuChip) {
      hs.appendChild(document.createTextNode(' · ' + heitiAf(nuChip) + ' '));
      const nb = document.createElement('b');
      nb.textContent = String(talaAf(nuChip));
      hs.appendChild(nb);
      hs.appendChild(document.createTextNode(' í dag'));
    }

    // ── Uppsöfnuð skuld: súla fyrir þá sem gleymdust (Agnar 23.09) ──────────
    // „Bæta við annarri súlu með þá sem var gleymt í fyrra og síðustu 2025, 2024."
    // Talan kemur úr 🟡 Slepptir í fyrra-flögunni sem 153 telur sjálft — hér er
    // EKKERT talið upp á nýtt, svo súlan getur ekki rekið í sundur við flöguna.
    // Smellur á súluna kveikir nákvæmlega sömu síu og flaggan.
    const skuldChip = Array.from(root.querySelectorAll('._ars-st'))
      .find(c => /slepptir/i.test(heitiAf(c)));
    if (skuldChip) {
      const skuldN = talaAf(skuldChip);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'arsm-b is-skuld' + (erVirk(skuldChip) ? ' is-on' : '');
      b.title = 'Gleymdust — síðasta skoðun 2025 eða fyrr.\nEKKI talin með: þeir sem þú virkjaðir aftur (↩) og afskráð félög (⛔).\nSmelltu til að sjá listann.';
      const h = skuldN ? Math.min(58, Math.max(12, Math.round(16 + ((skuldN - lagst) / bil) * 44))) : 6;
      b.innerHTML = '<i style="height:' + h + 'px"></i><em></em><u></u>';
      b.querySelector('em').textContent = 'Gleymt';
      b.querySelector('u').textContent = skuldN ? String(skuldN) : '—';
      b.addEventListener('click', () => skuldChip.click());
      strip.insertBefore(b, strip.children[1] || null);
      strip.style.gridTemplateColumns = 'repeat(' + (chips.length + 1) + ',minmax(0,1fr))';
    }

    row.parentNode.insertBefore(strip, row);
    row.dataset.arsm = 'falid';
  }

  // ── 2 · síustikan (segmentuð stika + Fleiri síur + virkar flísar) ─────────
  function siur(root) {
    const row = root.querySelector('._ars-statusrow');
    if (!row) return false;
    const chips = Array.from(row.querySelectorAll('._ars-st'));
    if (chips.length < 8) return false;
    const adalNr = c => ADAL.findIndex(re => re.test(heitiAf(c)));
    const adal = chips.filter(c => adalNr(c) >= 0).sort((a, b) => adalNr(a) - adalNr(b));
    const auka = chips.filter(c => adalNr(c) < 0);
    if (!adal.length || !auka.length) return false;

    // Stikan SJÁLF er filterstrip 153 — við bætum í hana og röðum með `order`,
    // svo leitarreiturinn haldi bendlinum við innslátt.
    const bar = row.closest('._ars-filterstrip') || row.parentNode;
    root.querySelectorAll('.arsm-verk').forEach(heimskila);
    root.querySelectorAll('.arsm-seg,.arsm-more,.arsm-tags,.arsm-verk').forEach(n => n.remove());

    // Daglegu síurnar — ein silfurstika, virk sía í málmi (eins og á borðinu).
    const seg = document.createElement('div');
    seg.className = 'arsm-seg';
    seg.setAttribute('role', 'tablist');
    adal.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      const virk = erVirk(c);
      b.setAttribute('aria-selected', String(virk));
      if (virk) b.className = 'is-on';
      const heiti = anTakna(heitiAf(c));
      b.textContent = heiti;
      if (/búið/i.test(heiti)) b.dataset.lit = 'graent';
      else if (/áætlun/i.test(heiti)) b.dataset.lit = 'rautt';
      else if (/eftir/i.test(heiti)) b.dataset.lit = 'gult';
      const n = talaAf(c);
      if (n) { const s = document.createElement('span'); s.textContent = String(n); b.appendChild(s); }
      b.addEventListener('click', () => c.click());
      seg.appendChild(b);
    });
    bar.appendChild(seg);

    // Hólfið með hinum síunum
    const virkAuka = auka.filter(erVirk);
    const wrap = document.createElement('div');
    wrap.className = 'arsm-more';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.appendChild(document.createTextNode('Fleiri síur'));
    if (virkAuka.length) {
      const bb = document.createElement('b');
      bb.textContent = String(virkAuka.length);
      btn.appendChild(bb);
    }
    const arrow = document.createElement('span');
    arrow.style.color = '#8a93a3';
    arrow.textContent = '▾';
    btn.appendChild(arrow);

    const menu = document.createElement('div');
    menu.className = 'arsm-menu';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;
    auka.forEach(c => {
      const it = document.createElement('button');
      it.type = 'button';
      it.setAttribute('role', 'menuitem');
      if (erVirk(c)) it.className = 'is-on';
      it.textContent = anTakna(heitiAf(c));
      const n = talaAf(c);
      if (n) { const s = document.createElement('span'); s.textContent = String(n); it.appendChild(s); }
      it.addEventListener('click', () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); c.click(); });
      menu.appendChild(it);
    });

    // „☐ fela" hakið situr INNI í stöðuröðinni (153 setur það á eftir „Slepptir í
    // fyrra"). Það fylgir þeirri síu, svo það fer með í hólfið.
    const fela = root.querySelector('#_ars-skiphide');
    if (fela) {
      const it = document.createElement('button');
      it.type = 'button';
      it.setAttribute('role', 'menuitem');
      if (fela.getAttribute('aria-checked') === 'true') it.className = 'is-on';
      it.textContent = String(fela.textContent || '').trim() + ' slepptu';
      it.title = fela.getAttribute('title') || '';
      it.addEventListener('click', () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); fela.click(); });
      menu.appendChild(it);
    }

    btn.addEventListener('click', () => {
      const opid = menu.hidden;
      menu.hidden = !opid;
      btn.setAttribute('aria-expanded', String(opid));
    });
    document.addEventListener('pointerdown', e => {
      if (!menu.hidden && !wrap.contains(e.target)) { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    }, true);
    wrap.appendChild(btn); wrap.appendChild(menu);
    bar.appendChild(wrap);

    // Bílstjóri (og Hönnunarhamur) fara út í hægri kantinn á sömu línu — á borðinu
    // stendur „Bílstjóri" þar. Röðin sem hýsti þá verður tóm og víkur.
    // Bílstjóri/Hönnunarhamur (317/318) eru EKKI færðir — aðeins fleytt til hægri þar
    // sem þeir standa. Fyrsta atlagan flutti þá inn í stikuna og þeir hurfu alveg af
    // síðunni: eigendurnir bæta þeim við einu sinni, svo þegar endurbygging fjarlægði
    // gáminn minn fóru takkarnir með. Þeir bera hvorki klasa né auðkenni þegar hér er
    // komið (mælt: `class=""`), svo þeir eru fundnir á textanum og aðeins stílaðir.
    Array.from(bar.parentElement.children).forEach(el => {
      if (el.tagName !== 'BUTTON') return;
      const t = el.textContent || '';
      // Hönnunarhamur er ekki á borðinu (Agnar: „það má taka út hönnunarham og
      // kort/listi"). Hann er falinn, ekki fjarlægður — Stílstjórinn er enn til staðar.
      if (/Hönnunarham/.test(t)) { el.style.setProperty('display', 'none', 'important'); return; }
      if (!/Bílstjóri/.test(t)) return;
      el.style.setProperty('float', 'right', 'important');
      el.style.setProperty('margin', '0 0 8px 7px', 'important');
      el.style.setProperty('height', '44px', 'important');
    });

    // Leitin ber orðalag borðsins (153 skrifar „🔎 Leita…").
    const leit = root.querySelector('#_ars-search');
    if (leit && !/heimilisfang/.test(leit.placeholder || '')) {
      leit.placeholder = 'Leita (nafn · kt · heimilisfang · póstnr.)…';
    }

    if (virkAuka.length) {
      const tags = document.createElement('div');
      tags.className = 'arsm-tags';
      const kick = document.createElement('i');
      kick.textContent = 'Virkar síur';
      tags.appendChild(kick);
      virkAuka.forEach(c => {
        const t = document.createElement('button');
        t.type = 'button';
        t.className = 'arsm-tag';
        t.title = 'Slökkva á síunni';
        t.innerHTML = '<i></i>';
        t.appendChild(document.createTextNode(anTakna(heitiAf(c))));
        const n = talaAf(c);
        if (n) { const b2 = document.createElement('b'); b2.textContent = String(n); t.appendChild(b2); }
        const x = document.createElement('u'); x.textContent = '✕'; t.appendChild(x);
        t.addEventListener('click', () => { const allt = chips[0]; if (allt) allt.click(); });
        tags.appendChild(t);
      });
      bar.parentNode.insertBefore(tags, bar.nextSibling);
    }
    return true;
  }

  // ── 2b · hetjuspjaldið: skiptistika + skýring (eins og á borðinu) ────────
  // Talan „28,3M" segir ekki hvað er búið og hvað er eftir; borðið sýnir það sem
  // eina rönd. Hér er EKKERT reiknað upp á nýtt: heildin og „þar af búið" eru lesin
  // úr textanum sem 153 skrifar, og staðafjöldinn úr data-reitunum sem 153 setur á
  // spjaldið sjálft (24.12.2026: áður úr grænu og rauðu spjöldunum, sem eru SÍUÐ eftir
  // mánuði — „31,8 m.kr · 37 staðir" þegar staðirnir voru 537).
  function hero(root) {
    const h = root.querySelector('.bstal-hero');
    if (!h || h.querySelector('.arsm-herobar')) return;
    const num = h.children[1], cap = h.children[2];
    if (!num || !cap) return;
    const les = s => {
      const m = String(s || '').match(/([\d.]+,?\d*)\s*M/i);
      return m ? parseFloat(m[1].replace(/\./g, '').replace(',', '.')) : NaN;
    };
    const heild = les(num.textContent);
    const buid = les(cap.textContent);
    if (!isFinite(heild) || !isFinite(buid) || heild <= 0) return;
    const eftir = Math.max(0, heild - buid);
    const kr = n => n.toFixed(1).replace('.', ',') + ' m.kr';
    const stadir = eigind => String(h.getAttribute(eigind) || '').trim();
    const GB = 'linear-gradient(180deg,#7fe0a8 0%,#23a35a 40%,#0b5a2e 60%,#137a41 100%)';
    const AB = 'linear-gradient(180deg,#ffe0a0 0%,#e0a93e 40%,#935f0d 60%,#b27b1c 100%)';
    const raun = (String(cap.textContent || '').match(/(\d+)\s*raunreikn/i) || [])[1];

    const bar = document.createElement('div');
    bar.className = 'arsm-herobar';
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', 'Skipting: búið ' + kr(buid) + ', eftir ' + kr(eftir));
    bar.innerHTML = '<span style="flex-grow:' + Math.round(buid * 10) + ';background:' + GB + '"></span>' +
      '<span style="flex-grow:' + Math.max(1, Math.round(eftir * 10)) + ';background:' + AB + '"></span>';

    const leg = document.createElement('div');
    leg.className = 'arsm-heroleg';
    const lina = (grad, heiti, tala, fjoldi) => {
      const em = document.createElement('em');
      em.innerHTML = '<i style="background:' + grad + '"></i>';
      em.appendChild(document.createTextNode(heiti + ' '));
      const b = document.createElement('b'); b.textContent = tala; em.appendChild(b);
      if (fjoldi) em.appendChild(document.createTextNode(' · ' + fjoldi + ' staðir'));
      return em;
    };
    leg.appendChild(lina(GB, 'Búið', kr(buid), stadir('data-buid-stadir')));
    leg.appendChild(lina(AB, 'Eftir', kr(eftir), stadir('data-eftir-stadir')));
    // (raunreiknuð stendur í rammanum efst til hægri, ekki í skýringarlínunni)
    // Merkimiðinn ber staðafjöldann eins og á borðinu: „VIRÐI ÁRSÞJÓNUSTU 2026 · 620 STAÐIR".
    const kick = h.children[0] && h.children[0].firstElementChild;
    const sub = root.querySelector('._ars-sub');
    const mst = sub ? String(sub.textContent || '').match(/([\d.]+)\s*með skráð/) : null;
    if (kick && !kick.dataset.arsmH) {
      kick.dataset.arsmH = '1';
      // „≈" er ekki á borðinu og staðafjöldinn fylgir merkimiðanum.
      kick.textContent = anTakna(kick.textContent) + (mst ? ' · ' + mst[1] + ' staðir' : '');
    }
    // „109 raunreiknuð" verður lítill rammi efst til hægri, eins og á borðinu.
    const raunT = (String(cap.textContent || '').match(/(\d+)\s*raunreikn/i) || [])[1];
    const haus0 = h.children[0];
    if (raunT && haus0 && !haus0.querySelector('.arsm-raun')) {
      const chip = document.createElement('span');
      chip.className = 'arsm-raun';
      chip.textContent = raunT + ' raunreiknuð';
      haus0.insertBefore(chip, haus0.lastElementChild);
    }

    // „28,3M" → „28,3 m.kr" eins og á borðinu (einingin í minna letri).
    const mt = String(num.textContent || '').trim().match(/^([\d.]+,?\d*)\s*M\.?$/i);
    if (mt) {
      num.textContent = mt[1] + ' ';
      const ein = document.createElement('span');
      ein.className = 'arsm-mkr';
      ein.textContent = 'm.kr';
      num.appendChild(ein);
    }

    cap.style.setProperty('display', 'none', 'important');
    h.appendChild(bar);
    h.appendChild(leg);
  }

  // ── 2d · hausinn og skýringar spjaldanna, orðrétt eins og á borðinu ──────
  // Agnar 22.09 strikaði undir hvert frávik: táknin í síunum, „= Búið-flagan",
  // „= Allt-flagan" og hlutfallið sem vantaði. EKKERT er reiknað upp á nýtt hér —
  // tölurnar eru lesnar úr spjöldunum sjálfum og settar saman í orðalag borðsins.
  const tala = s => {
    const m = String(s || '').match(/(\d[\d.]*)/);
    return m ? +m[1].replace(/\./g, '') : NaN;
  };

  function haus(root) {
    const h1 = root.querySelector('#ars-main h1');
    if (!h1) return;
    // Kickerinn: „— ÁRSSKOÐUN · 2026" með rauðu striki, án húss-táknsins.
    const box = h1.parentElement;
    const kick = box && Array.from(box.children).find(e => e !== h1 && /ÁRSSKOÐUN/i.test(e.textContent || ''));
    if (kick && !kick.dataset.arsmK) {
      kick.dataset.arsmK = '1';
      kick.textContent = 'Ársskoðun · ' + new Date().getFullYear();
      kick.style.setProperty('color', '#f0584c', 'important');
      kick.style.setProperty('font-family', MONO, 'important');
      kick.style.setProperty('font-size', '11px', 'important');
      kick.style.setProperty('font-weight', '700', 'important');
      kick.style.setProperty('letter-spacing', '.2em', 'important');
      kick.style.setProperty('text-transform', 'uppercase', 'important');
      const strik = document.createElement('span');
      strik.setAttribute('aria-hidden', 'true');
      strik.style.cssText = 'display:inline-block;width:22px;height:2px;background:#f0584c;margin-right:9px;vertical-align:middle';
      kick.insertBefore(strik, kick.firstChild);
    }
    // Húss-táknið við titilinn er ekki á borðinu.
    const takn = box && box.parentElement ? Array.from(box.parentElement.children).find(e => e !== box && /^[^\p{L}\p{N}\s]{1,3}$/u.test((e.textContent || '').trim())) : null;
    if (takn) takn.style.setProperty('display', 'none', 'important');
    // Undirtextinn fær tímastimpilinn og lokaorðin.
    // 23.09.2026: VIÐBÓT, ekki yfirskrift. Áður var `sub.textContent = …` sett á alla
    // línuna — það fletti út hnútunum sem 153 á þar (🟡 „slepptir faldir"-tengillinn og
    // ↩ „sýna líka undanskilda"-rofinn urðu að dauðum texta). Stimpillinn fær nú sinn
    // eigin hnút aftast og hreyfir ekkert annað.
    const sub = root.querySelector('._ars-sub');
    if (sub && !sub.querySelector('._ars-stimpill')) {
      const d = new Date();
      const p = n => String(n).padStart(2, '0');
      const s = document.createElement('span');
      s.className = '_ars-stimpill';
      s.textContent = ' · ' + p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() +
        ', ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ' — árið gert upp stað fyrir stað';
      sub.appendChild(s);
    }
  }

  function spjold(root) {
    const grid = root.querySelector('._ars-statgrid');
    if (!grid) return;
    const les = sel => tala((root.querySelector(sel) || {}).textContent);
    const fjoldi = les('._kpi--hlut ._kpi-n');
    const buid = les('._kpi--graent ._kpi-n');
    const eftir = les('._kpi--rautt ._kpi-n');

    // Búið: „56% af borðinu · 365 með 2026-skýrslu skjalfesta"
    const g = root.querySelector('._kpi--graent ._kpi-s');
    if (g && !g.dataset.arsmS && isFinite(buid) && isFinite(fjoldi) && fjoldi > 0) {
      g.dataset.arsmS = '1';
      const hali = String(g.textContent || '').split('·').slice(1).join('·').trim();
      g.textContent = Math.round(buid / fjoldi * 100) + '% af borðinu' + (hali ? ' · ' + hali : '');
    }

    // Eftir: „101 komin á tíma · 6 án mánaðar · 163 eiga mánuð framundan"
    const r = root.querySelector('._kpi--rautt ._kpi-s');
    if (r && !r.dataset.arsmS) {
      r.dataset.arsmS = '1';
      const t = anTakna(r.textContent);
      const komin = tala(t);
      const anMan = tala((t.split('·')[1] || ''));
      const framundan = (isFinite(eftir) && isFinite(komin) && isFinite(anMan)) ? eftir - komin - anMan : NaN;
      r.textContent = t + (isFinite(framundan) && framundan > 0 ? ' · ' + framundan + ' eiga mánuð framundan' : '');
    }

    // Fjöldi: „355 búið + 270 eftir + 7 óvíst" og „12 staðir eru án skráðra tækja"
    const hlut = root.querySelector('._kpi--hlut');
    const hs = hlut ? Array.from(hlut.querySelectorAll('._kpi-s')) : [];
    if (hs.length && !hlut.dataset.arsmS) {
      hlut.dataset.arsmS = '1';
      const sumLina = hs.find(e => /\+/.test(e.textContent || '')) || hs[hs.length - 1];
      const tolur = String(sumLina.textContent || '').match(/\d[\d.]*/g) || [];
      // 153 skrifar „✅ a + 🗓️ b + ❓ c = d“, en sleppir ❓-liðnum þegar óvíst er 0 („✅ a + 🗓️ b = d“).
      // Þá er þriðja talan samtalan, ekki óvíst — lesa hana sem óvíst gaf t.d. „55 óvíst“ í stað 0.
      const ovist = tolur.length >= 4 ? +tolur[2].replace(/\./g, '') : (tolur.length === 3 ? 0 : NaN);
      if (isFinite(buid) && isFinite(eftir) && isFinite(ovist)) {
        sumLina.textContent = buid + ' búið + ' + eftir + ' eftir + ' + ovist + ' óvíst';
      } else {
        sumLina.textContent = anTakna(sumLina.textContent).replace(/\s*=\s*[\d.]+\s*$/, '');
      }
      hs.filter(e => e !== sumLina).forEach(e => e.style.setProperty('display', 'none', 'important'));
      // Staðir án skráðra tækja — munurinn sem stendur í undirtextanum.
      const sub = root.querySelector('._ars-sub');
      const m = sub ? String(sub.textContent || '').match(/([\d.]+)\s*með skráð/) : null;
      const medTaeki = m ? +m[1].replace(/\./g, '') : NaN;
      if (isFinite(medTaeki) && isFinite(fjoldi) && fjoldi - medTaeki > 0 && !hlut.querySelector('.arsm-hlut-extra')) {
        const x = document.createElement('div');
        x.className = '_kpi-s arsm-hlut-extra';
        x.textContent = (fjoldi - medTaeki) + ' staðir eru án skráðra tækja';
        sumLina.parentNode.insertBefore(x, sumLina.nextSibling);
      }
    }
  }

  /* 01.10.2026 (Agnar: „númer takkinn virkar ekki að opna"): samruni 153 skiptir
   * #_ars-pnr-row út í HEILU LAGI við hverja teikningu (auðkennið byrjar á `_ars-`),
   * svo ferskur „📍 Númer" lenti í földu röðinni og takkinn í hausnum var gamall
   * tvíburi — aria-expanded stóð í false og hlustun 153 sat á þeim falda. Hér er
   * ferski takkinn tekinn upp í hausinn og sá gamli fer. bygg() er kallað beint úr
   * render() 153, FYRIR bindingarnar, svo smellhlustunin lendir á takkanum sem sést.
   * Ferskur takki í röðinni = ný teikning; sé hann ekki þar er þegar búið að skipta. */
  function ferskirTakkar(root) {
    const verkf = root.querySelector('.arsm-sec .arsm-verkf');
    const row = root.querySelector('#_ars-pnr-row');
    if (!verkf || !row || !row.querySelector('#_ars-pnr-btn')) return;
    let a = null;
    ['_ars-pnr-btn', '_ars-pnr-clear'].forEach(id => {
      const nyr = row.querySelector('#' + id);
      const gamlir = Array.from(root.querySelectorAll('[id="' + id + '"]')).filter(n => n !== nyr);
      const iHaus = gamlir.find(n => n.parentElement === verkf);
      if (nyr) {
        HEIM.set(nyr, row);
        nyr.style.removeProperty('display');
        if (iHaus) iHaus.replaceWith(nyr);
        else verkf.insertBefore(nyr, a ? a.nextSibling : verkf.firstChild);
        a = nyr;
      }
      // „✕ Sýna öll" teiknast aðeins meðan sía er á — án fersks eintaks fer það gamla.
      gamlir.forEach(n => { if (n.isConnected) n.remove(); });
    });
  }

  // ── 2c · kortið: málmhaus ofan á Leaflet-fletinum ────────────────────────
  // Kortið sjálft er ÓBREYTT (Leaflet + Esri-flísar úr mapfix). Hér bætist aðeins
  // haus ofan á spjaldið og „Fela kort"-takkinn flyst þangað meðan kortið er opið —
  // eins og á borðinu. Sé kortið lokað fer takkinn aftur í hlutahausinn.
  function kort(root, verkf) {
    const panel = document.getElementById('_arsmap-panel');
    if (!panel) return null;
    const opid = getComputedStyle(panel).display !== 'none';
    const gamall = panel.querySelector('.arsm-korthaus');
    if (!opid) { if (gamall) { heimskila(gamall); gamall.remove(); } return null; }

    // Kortatakkinn er valinn á TEXTANUM — í hlutahausnum standa líka „📍 Númer ▾"
    // og sá takki lenti í kortahausnum þegar valið byggði á röð (mælt 22.09).
    const finna = el => (el ? Array.from(el.querySelectorAll('button')).find(b => /kort/i.test(b.textContent || '')) : null);
    const takki = finna(panel) || finna(document.getElementById('_arsmap-wrapper')) || finna(verkf);
    if (gamall) { heimskila(gamall); gamall.remove(); }

    const sub = root.querySelector('._ars-sub');
    const m = sub ? String(sub.textContent || '').match(/([\d.]+)\s*með skráð/) : null;
    const fjoldi = m ? m[1] : String(document.querySelectorAll('#_arsmap-panel .leaflet-marker-icon').length || '');

    const haus = document.createElement('div');
    haus.className = 'arsm-korthaus';
    const v = document.createElement('div');
    v.className = 'arsm-kh-v';
    v.innerHTML = '<span class="arsm-led"></span>';
    const b = document.createElement('b');
    b.textContent = 'Kort' + (fjoldi ? ' · ' + fjoldi + ' staðir' : '');
    const s = document.createElement('small');
    s.textContent = 'Leaflet + Esri-flísar (óbreytt kort) · smelltu á punkt til að opna staðinn';
    v.appendChild(b); v.appendChild(s);
    const h = document.createElement('div');
    h.className = 'arsm-kh-v';
    const leg = document.createElement('span');
    leg.className = 'arsm-leg';
    leg.innerHTML = '<i style="background:#23a35a"></i>Búið<i style="background:#d3ab4e;margin-left:8px"></i>Eftir<i style="background:#c92a2a;margin-left:8px"></i>Á eftir';
    h.appendChild(leg);
    if (takki) { faera(takki, h); klaeda(takki); }
    haus.appendChild(v); haus.appendChild(h);
    panel.insertBefore(haus, panel.firstChild);
    return takki;
  }

  // ── 3 · hlutahaus yfir töflunni ───────────────────────────────────────────
  function hlutahaus(root) {
    const wrap = root.querySelector('.data-table-wrap, ._ars-tblscroll');
    if (!wrap) return;
    const gamall = root.querySelector('.arsm-sec');
    if (gamall) { heimskila(gamall.querySelector('.arsm-verkf')); gamall.remove(); }
    // Talan er ekki reiknuð hér — hún er LESIN af línunni sem 153 skrifar sjálft
    // („Sýni 632 af 655 viðskiptavinum"). Tvær talningar á sama hlut reka í sundur.
    let talning = '';
    const lina = Array.from(root.querySelectorAll('div')).find(
      d => d.children.length <= 2 && !d.closest('.arsm-sec') &&
        /^\s*Sýni\s+[\d.]+\s+af\s/.test(d.textContent || '')
    );
    if (lina) {
      // Orðalag borðsins: „53 af 632 í þessari síu" (153 skrifar „Sýni 53 af 632
      // viðskiptavinum" — sömu tölur, bara borðið sitt snið).
      const t = String(lina.textContent || '').trim().replace(/\s+/g, ' ');
      const m = t.match(/Sýni\s+([\d.]+)\s+af\s+([\d.]+)/);
      talning = m ? (m[1] + ' af ' + m[2] + ' í þessari síu') : t;
      lina.style.setProperty('display', 'none', 'important');
    } else {
      talning = root.querySelectorAll('table.data-table tbody tr').length + ' raðir';
    }
    // „· raðað eftir <dálki>" — lesið af dálkahausnum sem ber örina, ekki giskað.
    const virkur = Array.from(root.querySelectorAll('table.data-table thead th')).find(th => {
      const ar = th.querySelector('.sort-ar');
      return ar && /[▲▼]/.test(ar.textContent || '');
    });
    if (virkur) {
      const heiti = String(virkur.textContent || '').replace(/[▲▼⇅]/g, '').trim().toLowerCase();
      if (heiti) talning += ' · raðað eftir ' + heiti;
    }

    const sec = document.createElement('div');
    sec.className = 'arsm-sec';
    const h = document.createElement('h2'); h.textContent = 'Staðirnir';
    const s = document.createElement('span'); s.textContent = talning;
    sec.appendChild(h); sec.appendChild(s);

    // Verkfærin sem stóðu í tveimur hálftómum röðum (póstnúmera-sían og kortatakkinn)
    // setjast hér til hægri — eins og „Númer ▾ · Raða ▾" á borðinu.
    const verkf = document.createElement('div');
    verkf.className = 'arsm-verkf';
    const pnrBtn = root.querySelector('#_ars-pnr-btn');
    const pnrClear = root.querySelector('#_ars-pnr-clear');
    const mapBtn = (() => {
      const w = document.getElementById('_arsmap-wrapper');
      return w ? w.querySelector('button') : null;
    })();
    faera(pnrBtn, verkf);
    faera(pnrClear, verkf);
    faera(mapBtn, verkf);
    if (verkf.children.length) sec.appendChild(verkf);

    const mark = wrap.closest('.thm') || wrap;
    mark.parentNode.insertBefore(sec, mark);
  }

  // ── Ferðanótan í þremur línum ────────────────────────────────────────────
  // Reiturinn sem 153 teiknar er `input` og getur ekki brotið línur. Hér er
  // textinn speglaður í lag OFAN Á honum sem brýtur sig í þrjár línur; um leið
  // og smellt er í reitinn víkur lagið og maður ritar í upprunalega reitinn.
  // Ekkert er fært, engin vistun afrituð — 153 á reitinn áfram.
  function notur(root) {
    root.querySelectorAll('td._ars-notacell').forEach(td => {
      const inp = td.querySelector('._ars-plannote');
      if (!inp) return;
      let lag = td.querySelector('._ars-nota3');
      if (!lag) {
        lag = document.createElement('div');
        lag.className = '_ars-nota3';
        lag.addEventListener('mousedown', e => { e.preventDefault(); inp.focus(); });
        td.appendChild(lag);
        inp.addEventListener('focus', () => td.classList.add('arsm-ritar'));
        inp.addEventListener('blur', () => { td.classList.remove('arsm-ritar'); lag.textContent = inp.value; td.classList.toggle('_er-med', !!inp.value); });
        inp.addEventListener('input', () => { lag.textContent = inp.value; td.classList.toggle('_er-med', !!inp.value); });
      }
      if (document.activeElement !== inp) lag.textContent = inp.value || '';
      td.classList.toggle('_er-med', !!inp.value);
      // Merkið sem CSS-reglan hvílir á: lagið er til, svo reiturinn má hverfa.
      td.classList.add('_ars-nota-lag');
    });
  }

  /* Hönnunarhamur og Bílstjóri eru EKKI hluti af smíðinni (aðrir eiga þá), og
   * þeir birtast oft EFTIR að undirskriftin er orðin stöðug. Væri þetta inni í
   * bygg() slyppi Hönnunarhamur fram hjá um leið og ekkert annað breyttist —
   * sem gerðist (Agnar 23.09: „taka í burtu hönnunarham", takkinn enn á skjánum). */
  function snyrtaAukatakka(root) {
    const bar = root.querySelector("._ars-filterstrip");
    const foreldri = bar ? bar.parentElement : root;
    if (!foreldri) return;
    Array.from(foreldri.children).forEach(el => {
      if (el.tagName !== "BUTTON") return;
      const txt = el.textContent || "";
      if (/Hönnunarham/.test(txt)) { el.style.setProperty("display", "none", "important"); return; }
      if (!/Bílstjóri/.test(txt)) return;
      el.style.setProperty("float", "right", "important");
      el.style.setProperty("margin", "0 0 8px 7px", "important");
      el.style.setProperty("height", "44px", "important");
    });
  }
  const OKKAR = '.arsm-strip,.arsm-seg,.arsm-more,.arsm-tags,.arsm-sec,.arsm-herobar,.arsm-heroleg,._ars-nota3,._ars-stimpill,.arsm-korthaus,.arsm-verkf,.arsm-verk';
  // Staðir sem hjúpurinn sjálfur hreyfir við (færir takka heim og aftur til baka).
  // Breytingar ÞAR mega ekki vekja nýja smíði — það var lykkjan sem hökti.
  const OKKAR_SNERTIR = '#_ars-pnr-row,#_arsmap-wrapper,#_arsmap-panel,._hh-toggle,._ars-filterstrip';

  /* Undirskrift sýnarinnar: allt sem smíðin byggir á. Sé hún óbreytt OG hlutarnir
   * okkar enn á sínum stað er EKKERT gert. Án hennar elti hjúpurinn sjálfan sig:
   * mælt 23.09 voru .arsm-seg/.arsm-more/.arsm-sec/.arsm-korthaus endurbyggð
   * 27 sinnum á 6 sekúndum (~4,5/s) — það var höktið sem Agnar sá. */
  let sidastaUndirskrift = '';
  function undirskrift(root) {
    const mo = Array.from(root.querySelectorAll('._ars-mo'))
      .map(c => (c.textContent || '').trim() + (c.getAttribute('aria-pressed') === 'true' ? '*' : '')).join('|');
    const st = Array.from(root.querySelectorAll('._ars-st'))
      .map(c => (c.textContent || '').trim() + (erVirk(c) ? '*' : '')).join('|');
    const lina = Array.from(root.querySelectorAll('div')).find(
      d => d.children.length <= 2 && !d.closest('.arsm-sec') && /^\s*Sýni\s+[\d.]+\s+af\s/.test(d.textContent || '')
    );
    const panel = document.getElementById('_arsmap-panel');
    const kortOpid = panel ? getComputedStyle(panel).display !== 'none' : false;
    return [mo, st, lina ? lina.textContent.trim() : '', kortOpid ? 'k1' : 'k0',
      root.querySelectorAll('table.data-table tbody tr').length].join('##');
  }
  function hlutarAStad(root) {
    return !!root.querySelector('.arsm-strip') && !!root.querySelector('.arsm-seg') && !!root.querySelector('.arsm-sec');
  }

  let t = null, inni = false;
  function bygg() {
    const root = document.querySelector('#view-arsskodun #ars-main');
    if (!root || !root.offsetParent) return;
    // Opin valmynd er ekki endurbyggð undan notandanum. (Mælt: að opna hana breytir
    // DOM-inu, sem vakti vaktarann, sem smíðaði hólfið upp á nýtt — lokað.)
    if (root.querySelector('.arsm-menu:not([hidden])')) return;
    // Síminn heldur sínum eigin strimli (331/382): stílarnir hér eru allir í
    // @media(min-width:901px), svo hjúpurinn stendur ósmíðaður þar.
    if (innerWidth < 901) { root.querySelectorAll(OKKAR).forEach(n => n.remove()); merkja(false); return; }
    // Ferski „📍 Númer" upp í hausinn — líka þegar undirskriftin er óbreytt (opna/loka
    // glugganum breytir henni ekki, en 153 teiknar röðina samt upp á nýtt).
    try { ferskirTakkar(root); } catch (_) {}
    // Ekkert breyttist og allt er á sínum stað → ekkert gert. (Sjá undirskrift().)
    try { snyrtaAukatakka(root); } catch (_) {}
    const nu = undirskrift(root);
    if (nu === sidastaUndirskrift && hlutarAStad(root)) return;
    sidastaUndirskrift = nu;
    inni = true;
    try {
      strimill(root);
      const iLagi = siur(root);
      haus(root);
      spjold(root);
      hero(root);
      hlutahaus(root);
      kort(root, root.querySelector('.arsm-verkf'));
      notur(root);
      merkja(iLagi !== false);
    } catch (e) {
      // Fellur hjúpurinn — upprunalegu raðirnar koma strax aftur, engin síulaus síða.
      merkja(false);
      console.warn('[394] hjúpur féll — upprunalegu raðirnar birtar aftur', e);
    }
    inni = false;
  }
  function schedule() { if (t || inni) return; t = setTimeout(() => { t = null; bygg(); }, 140); }

  function start() {
    injectCss();
    const v = document.getElementById('view-arsskodun');
    if (!v) { setTimeout(start, 1000); return; }
    schedule();
    // Aðeins breytingar sem 153 gerir telja. Breytingar innan okkar eigin hluta
    // (súlur, stika, flísar, haus) eru hunsaðar, annars elti hjúpurinn sjálfan sig.
    new MutationObserver(ms => {
      for (const m of ms) {
        const el = m.target && m.target.nodeType === 1 ? m.target : (m.target && m.target.parentElement);
        if (el && el.closest && (el.closest(OKKAR) || el.closest(OKKAR_SNERTIR))) continue;
        schedule();
        return;
      }
    }).observe(v, { childList: true, subtree: true });
    addEventListener('resize', schedule);
  }
  // 24.09.2026 (Agnar: „reyndu að ná öllu hoppi af ársskoðun síðunni"): 153 teiknar töfluna úr ræsi-skyndiminninu (360) ~1 s eftir
  // ræsingu, en DOMContentLoaded kemur ekki fyrr en allar ~280 skrifturnar hafa keyrt — beðið eftir DCL + 1,2 s þýddi að hjúpurinn
  // kom allt að 6 s Á EFTIR töflunni (mælt: taflan 556 → 492 px 7,3 s eftir hleðslu, síuflísarnar brotnuðu um 3–4 línur á meðan).
  // Byrja strax: start() bíður sjálf eftir #view-arsskodun og 153 kallar bygg() beint eftir hverja teikningu.
  start();

  window.ArsVinnusvaedi = { bygg };
  console.log('[394] Ársskoðun: strimill + síustika');
})();
/* === END ÁRSSKOÐUN VINNUSVÆÐI === */
