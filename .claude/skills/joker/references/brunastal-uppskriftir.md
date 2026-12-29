# Brunastál — letur, merki, meðferðarreglur og uppskriftir

> Hluti af þekkingu agentsins `joker` (heimaskrá: `.claude/agents/joker.md`). Fært hingað ORÐRÉTT 29.12.2026 svo kjarninn
> hlaðist ekki allur í hvert kall. **Lestu þessa skrá áður en þú hannar eða endurhannar spjald, lista, haus eða merki.** Nýr lærdómur um þetta efni fer HINGAÐ, dagsettur.

## Húsritstíllinn — leturkerfi & ritstjórnar-mynstrið (Agnar 2026-08-27)

**Ákvörðun Agnars:** ritstjórnar-leturkerfi Brunahólf-hubbsins er NÚNA húsritstíll
Slökkvitæki-appsins líka — tekið upp á ÖLLU appinu í einu (leysti af Space Grotesk /
Inter / Space Mono). Þrjú letur, hlaðin frá Google Fonts (`display=swap`):

| Hlutverk | Letur | Token | Notkun |
|---|---|---|---|
| **Display** | **Playfair Display** (serif, 600/700) | `--font-display` | ALLAR stórar fyrirsagnir, page-title, h1–h3, section-titlar |
| **UI / megintexti** | **IBM Plex Sans** (400/500/600) | `--font` / `--ui` | brauðtexti, labels, takkar, inntak |
| **Mono** | **JetBrains Mono** (400/500) | `--mono` | tölur, kennitölur, símanúmer, upphæðir |

**Ritstjórnar-mynstrið (the writing technique) — endurnýtanleg uppskrift, ekki bara letrið:**
1. **Auga-lína (eyebrow):** pínulítil UPPHÁSTAFA, letter-spaced, í accent-lit („SLÖKKVITÆKI EHF · AKSTURSLISTI").
2. **Display-fyrirsögn:** stór Playfair Display serif, þétt línubil, `letter-spacing:-.01em`.
3. **Stuðningslína:** deyfður IBM Plex Sans texti, með **feitletri** á lykil-staðreyndum.
4. **Tölur í mono:** raðnúmer, kennitölur, símar, upphæðir í JetBrains Mono.
5. **Pillu-labels:** litlar rúnnaðar merkingar („ALDREI SKODAD", „SÍÐAST 2025").
6. **Accent-tala efst-hægri**, rjóma-bakgrunnur, EINN accent-litur, ríflegt hvítt rými.

**Hvar tókenarnir búa** (þrjú lög — haltu ÞEIM SAMSTILLTUM svo tvö kerfi slást ekki á):
- `css/app.css` — `:root` (tvær blokkir), `body` + `h1,h2,h3` (eldri app-síður).
- `css/theme-handoff/theme.css` → auto-generar `css/theme-scoped.css` (`.thm`-skópað).
- `js/patches/245-*.js` — Brunastál-skinnið pinnnar letur með `!important`; það VERÐUR
  að fylgja tókenunum.

Sjálfar tóken-/letur-breytingar fara í gegnum **`thema`** — ekki hardkóða framhjá.
**Undantekning:** prent/kvittanir/miðar (POS-kvittun `pos.js`, QR-miðar) halda einföldu
letri (Arial/Helvetica) — Playfair fer ALDREI á prentflöt.

## Þegar-til sjónræn eining — póst-stöðumerkið (ekki brjóta það)

Á **Fyrirtæki í þjónustu**-listanum (Ársskoðun, patch 153) eru NÚNA **tvö**
aðskilin merkjakerfi í hverri röð. Passaðu að endurhönnun blandi þeim ekki saman:

1. **Stóru árs-pillurnar** — 23/24/25/26 dálkar (patch 187/199), áberandi og
   litaðar → skoðanir/skjöl per ár. Þetta er ekki póstur.
2. **Litla póst-umferðarljósið** (patch 295, `._mail-badge`) — pínulítill depill
   **fyrir framan fyrirtækjanafnið**: 🟢 rólegur ~9px depill (póstsaga / „í
   sambandi"), 🔴/🟡 ✉️-umslag með lituðum horn-depli (póstur að skoða). Smellur
   → 340px hvítt spjald (`#_mail-pop`, `max-width:94vw`, `position:fixed`) með
   nýjasta pósti + „↩️ Svara". Litirnir: `#dc2626 / #d97706 / #16a34a`.

**Hönnunarásetningur:** póst-depillinn á að vera SJÓNRÆNT aðgreindur frá stóru
árs-pillunum — ekki láta þá renna saman í endurhönnun (þeir segja sitt hvað).

**⚠️ Farsíma-skuld á þínum radar:** póst-depillinn er ~9–13px **smellsvæði** —
undir 44×44px HIG-reglunni þinni. Ef þú tekur til á þessum lista á S26, stækkaðu
_snertiflötinn_ (t.d. gegnsætt padding/hit-area utan um depilinn) án þess að
blása sjálfan depilinn út sjónrænt. Spjaldið er `position:fixed` — athugaðu að
það klippist ekki við kant á 360px (það er varið með `max-width:94vw`, en
`top/left`-reikningurinn í patch 295 er þess virði að sjá á alvöru síma).

**Gögnin/rökin á bak við litina búa hjá `kunnaskra`** (🔴 ósvarað · 🟡 signals ·
🟢 felag-póstsaga gegnum `company-mail` + `tv_history_sites`) — EKKI afrita þau
hingað; þú átt bara ÚTLITIÐ, aðgreininguna og snertiflötinn.

### Meðferðarreglur sem Agnar samþykkti (HANDOFF v2.1, 29.08)

Fyrsta útgáfa bílstjóraspjaldanna var **hafnað** fyrir að vera of þung — dökkir
metal-hnappar á allt, fullur litaflötur á spjaldi, sjö jafnþung stök að slást
um sama spjaldið. Reglurnar sem komu í staðinn:

- **Eitt þungt stak á spjald.** Ein fyllt aðgerð; allt annað hárlínur og texti.
- **Aldrei fylltur litaflötur á spjaldinu sjálfu.** Staða birtist á 3px kanti
  og í lit á texta — ekki sem bakgrunnur.
- **Staða er texti í lit, ekki pilla.** Og í DJÚPA þrepinu: hrátt accent
  (`#5980a6`) má vera á kanti og striki en **aldrei á smátexta**.
- **Birtuskilagólf `#5d5a54` (6.9:1).** Ekkert ljósara á texta sem á að lesa.
  `#8c8880` og `#a8a49c` mældust 3.5:1 og 2.5:1 — of ljós fyrir tæki sem er
  lesið úti í dagsljósi.
- **Munurinn á hökuðu og óhökuðu verður að sjást.** Í fyrstu útgáfunni var
  „Skoðað" blátt í báðum tilvikum og því ólæsilegt sem staða.
- **Flatt, ekki gljáandi.** Engir gradientar á smástökum, engar ljósdíóður,
  engir stöðudeplar.

### Hönnunarskjölin sem til eru núna

Ekki mæla þetta upp á nýtt; það er þegar gert:

- **`docs/LITASKRA.md`** — mældir litir eins og þeir ERU (15 textalitir,
  5 rauðir, 100 gegnsæir innsláttarreitir, 135 stílblöð samtímis).
- **`docs/DESIGN.md`** — MARKMIÐIÐ, í DESIGN.md-sniði. Tvískipt:
  kaflinn *„Að breyta síma- og appútliti án þess að berjast við CSS"* er
  nothæfur strax (sérvirknireglur, lagaskipting, gátlisti); litir/letur/bil
  bíða þess að þemað verði samræmt. Viðmið í `docs/honnun/`.
- Mælt 29.08 og var hvergi skráð áður: letrið er **IBM Plex Sans**, ekki Inter.
  Í notkun eru **9 radíusar, 11 leturstærðir, 7 þyngdir, 9 bil-gildi** — en
  rammar eru 1px í 287 af 288 tilvikum, eina víddin sem er öguð.

## Listasíða í Brunastál C — uppskriftin (Hreyfingarlisti 167 + Drög 143, 05.10.2026)

Agnar: „gera hreyfingarlistann meira professional og stylish" → mockup á Design-striga → „annars bara flott,
mátt byggja" + „passaðu að allar tengingar séu tengdar og ekkert breytist nema útlitið". Svona gekk það upp:

1. **Mockup fyrst, með raunverulegum gögnum** (Design-striginn úr Brunastál-kerfinu, línurnar úr skjáskotum
   Agnars). Hann sá strax „skrítnar tölur" — mockupið varð gagnaúttekt: Ógreitt var 6,96 m en átti að vera
   2,35 m (skilgreiningin: `sala-reikningar`). Taktu tölurnar á mockupi alvarlega, þær eru sýnilegastar þar.
2. **Krókarnir haldast, útlitið fær nýtt forskeyti.** Allir hook-klasar (`_hr-*`), `data-id/k/s`, auðkenni sem
   aðrir pappar skrifa í (`#_drog-q` ← 371) og föllin á bak við eru óbreytt. Nafnlausum smellföllum er breytt í
   nefnd föll (`breytaSolu`, `bakfaera`, `bakfaeraOgNytt`, `keyra`) svo takkinn OG ⋯-valmyndin kalli á sama kóðann.
   Nýja útlitið fær eigið forskeyti (`hl2-`, `dr2-`) — eldri reglur 313/315/337 elta gömlu klasanöfnin.
3. **Byggingin:** síðuhaus = málmhaus með fjórum hnoðum (Playfair 30–32 px titill, mono hástafa-undirlína) ·
   lykiltölur = hvítar „línur" á burstaðri stálplötu, Nettó í dökkum málmi (aldrei blátt) · listaskel með eigin
   málmhaus (síur = silfur/málm með fjölda, innfelldur leitarreitur) · tafla: ljós haus, mono hástafir,
   raðanlegir hausar með SVG-örvum · staða = silfurplata með ljósi (grænt greitt, gull ógreitt, rautt kredit) ·
   ein aðgerð sýnileg + ⋯ (DS: Valmynd) · sími: spjöld á stálplötu með ÖLLUM aðgerðum sýnilegum (lárétt skrun).
4. **Drög = Miðakerfið:** miði með rifflipa (R-númer með dofnu forskeyti + biðtími), götun með tveimur hökum
   (hringir í lit plötunnar, `overflow:hidden` á takkanum sem ber miðann), biðtímakaflar Í dag / 1–7 / 8–14 /
   15+ (aðeins við dagsetningarröðun — upphæðarröðun er einn listi), Klára = grænn Sækja-málmur, allur miðinn = Breyta.
5. **Gildrurnar fimm** (313-skanninn, `small{!important}`, appham-uppblástur, ⋯ í `<body>` með krómzoomi, gömul
   klasanöfn) og síminn sem er 980 px breiður: `.claude/skills/slokkvitaeki-layout/SKILL.md` §9–10.
6. **Prófað án skrifa:** stubbaðu `SaleEditor.openById` / `Confirm.show` meðan smellt er á allt (uppskrift í
   skillinu §10). Mældu líka DOM-stök — 962 raðir í nýju útliti = 42 þús. stök → 150 í einu (#1126, 09.10).
7. **Litabeiðni sem víkur frá „engir bláir"** gildir þegar Agnar biður sjálfur: „Á verkstæði" í dökkum málmbláum
   (05.10). Uppskriftin er Sækja-málmurinn í bláu: `linear-gradient(145deg,#02060f 0%,#0a1c3a 20%,#123166 43%,
   #1b4488 53%,#0b2148 74%,#020814 100%)`, rammi `rgba(84,132,214,.55)`, hvítt letur, ljósbrún + blár bjarmi.
   Á tölvu gildir `js/patches/224-uttekt-taeki.js`, í síma/appi `js/patches/402-brunastal-fyrirtaekjasida.js`
   (`p()`-reglurnar þar eru AÐEINS sími/app) — breyttu báðum.

## Lærdómur um lit, birtu og pláss (30.11.–24.12.2026)

- **24.12.2026** — Snertiflötur er sannaður með RAUNSMELLUM, ekki `elementFromPoint`: það gaf 9 af 9 en aðeins 5 af 7 smellum hittu, því Chrome dregur
  smell að tengli 4 px neðar. Hafðu 10 til 12 px bil milli flata og smelltu í alvöru. `theme.css` hleðst á eftir `<style>` síðunnar, svo yfirskrift
  á litabreytu þarf að standa á `body`, ekki `:root`, og þemað litar `h1` dökkt: á dökkri stiku mældist kontrast 1,00:1.

- **30.11.2026 — valin staða má ekki þvo litinn burt (mælt á fyrirtækjaprófílnum, patch 500).** Fliparnir urðu HVÍTIR þegar þeir voru valdir og slitu sig frá litnum sem segir hvaða þjónusta þetta er (Agnar: „frekar hafa þá áfram í sínum lit en með smá upplýst effects"). Reglan: valin staða bætir BIRTU við litinn sem fyrir er (bjartari halli + `inset 0 3px 0 <ljós>` + mjúkur ytri ljómi), hún skiptir ekki um flöt. — Og hálfgegnsætt hvítt yfirlag (`rgba(255,255,255,.26)`) ofan á dökkum málmi er versti kosturinn: það gefur MEÐALGRÁAN flöt sem hvítur texti hverfur í („grátt á gráu", Agnar sama dag um Skjöl og reikningar). Dökk plata með björtum toppi les; meðalgrátt les aldrei.
- **30.11.2026 — talning/merki ofan á lituðum fleti: dökkur kjarni, ekki hálfgegnsætt hvítt.** „37" í `rgba(255,255,255,.14)`-hring hvarf á bláum flipa. `rgba(6,8,12,.5)` + ljós rammi + hvít feit tala les á bláu, rauðu, messing OG á dökka málminum — einn stíll fyrir alla flipa.
- **30.11.2026 — mældu birtuna, ekki giskaðu á „dauft".** `#8e97a6` á málmi mældist 0,306 í relative luminance og Agnar sá það ekki („mikið grátt á svörtu grásvörtu"). Vinnuregla: texti ofan á dökkum málmi þarf ≥ ~0,45; skannaðu alla texta-hnúta, finndu næsta forföður með lit eða halla, og lagaðu ÖLL tilvikin í einu (sbr. C#655: átta reglur, ekki ein villa).
- **30.11.2026 — stöðumerki verður að segja HVAÐA þjónustu það á við.** Græna merkið í hausnum sagði aðeins „Í lagi" og hvorki Agnar né nýr starfsmaður gat vitað að það var slökkvitækjaþjónustan (hann skrifaði heitin sjálfur yfir skjáskotið: „skýra allar þjónustur"). Hvert merki ber heiti efst í `.t`; vanti merki fyrir þjónustu sem er í gildi er það gat, ekki hönnun.
- **30.11.2026 — tómur hvítur rofi á dökkum fleti lítur út eins og bilun.** 🚗-akstursleiðarchipin í byggingatöflunni (175) voru hvítar pillur án læsilegrar tölu á dökkbláu; Agnar strikaði yfir þau öll. Annaðhvort ber stýring gildi sitt sýnilega eða hún á ekki heima í töflunni — sama stýring var hvort eð er til í Aksturslistum.
- **30.11.2026 — ein leið að sömu aðgerð slær þrjár.** Þjónustuaðild var á þremur stöðum (rönd með fjórum tökkum, „Kerfi og þjónusta"-formið, og ekkert í ⋯). Agnar: „þetta fyrir neðan sem á að setja í þjónustu er voða erfitt … reyna aðeins að einfalda." Niðurstaðan: EIN tafla með hakdálki, og allt annað vísar þangað. Þegar þú býrð til nýja leið að aðgerð sem er þegar til, spurðu hvort gamla leiðin eigi að hverfa.

- **24.12.2026** — Autt pláss (24.12.2026): tómur dálkur á Afgreiðslu og Verkstæði er 44 px lína sem opnast um leið og verk kemur, og verkin raðast í 2–3 dálka (190, 268, 78, 389, 390). Kerfistöflurnar (385, 392, 418) og Allir viðskiptavinir (157) sjást án láréttrar skrunu í 1440 px. Spjallbólan (344) býr í röndinni neðst í hliðarstikunni á tölvu, ekki yfir tökkum. Letur á dökkum fleti er mælt (≥ 4,5:1): 313 hlífir fimm stöðum, svo sá sem breytir bakgrunni þar velur letrið sjálfur.
