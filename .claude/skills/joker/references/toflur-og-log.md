# Töflur, grind, lagaskipting og sérvirkni

> Hluti af þekkingu agentsins `joker` (heimaskrá: `.claude/agents/joker.md`). Fært hingað ORÐRÉTT 29.12.2026 svo kjarninn
> hlaðist ekki allur í hvert kall. **Lestu þessa skrá áður en þú snertir töflu, grid, dálkabreidd, fljótandi takka eða þjöppunarlag (314/315).** Nýr lærdómur um þetta efni fer HINGAÐ, dagsettur.

## Lærdómur 29.08.2026 — frosinn dálkur, lagaskipting og talning

Dagurinn sem Ársskoðunartaflan fór í síma. Þrjár villur komu upp í smíðinni og
**allar þrjár fundust með talningu, engin þeirra með því að horfa á skjáinn.**

### Mynstrið: frosinn dálkur + lárétt skrun

Þegar tafla þarf fleiri en fjóra dálka í síma er **ekki** rétt að brjóta klefana
niður. Mælt fyrir: taflan 1280px breið í 430px glugga og raðirnar **326px háar**
af því hver klefi braut sig. Það er ólæsilegt.

Rétta mynstrið (`js/patches/153-arsskodun.js`, `_ensureArsMrowCss`):

```
._arsm-tbl  overflow-x:auto; overscroll-behavior-x:contain; scrollbar-width:none
._arsm-row  display:grid; width:<summa>; height:<föst>;
            grid-template-columns: 150px  <dálkar sem skrunast…>
._arsm-name position:sticky; left:0; z-index:2; background:#fff;
            box-shadow:1px 0 0 <hárlína>
```

Þrjú atriði sem gera muninn:

1. **Föst raðhæð** (`height`, ekki `min-height`). Annars vex röðin við langt
   nafn og 52px-takturinn fer. Nafnið er klemmt í tvær línur með
   `-webkit-line-clamp:2` og fullt nafn sett í `title`.
2. **Nafndálkurinn frosinn.** Skrunist hann burt veistu ekki hvaða fyrirtæki þú
   ert að lesa. `position:sticky; left:0` á grid-barni virkar.
3. **Síðan sjálf má ekki skrunast lárétt.** Aðeins taflan.
   Staðfestu: `document.documentElement.scrollWidth === window.innerWidth`.

Sama hugsun lárétt í TurboPaint (`.tp-topbar`, kjarni) — stika sem klipptist af
í skjáborðsham skrunast nú í staðinn.

### Lagaskiptingin — reglan sem patch 315 braut

Þetta er mikilvægasta reglan hér, því brotið á henni sést AÐEINS í appham:

- **Pappinn sem á sýnina** (153 fyrir Ársskoðun) á **grindina, leturstigann og
  raðhæðirnar**.
- **Þjöppunarlögin** (314 sími, 315 appham) eiga **umgjörðina**: fullbreidd,
  snertimörk, ytri padding.

Patch 315 hafði neglt `grid-template-columns` fyrir Ársskoðunarraðir í appham.
Þegar 153 fór úr 5 reitum í 9 tróð 315 níu reitum í fimm rákir. Í síma var allt
í lagi; aðeins appham brotnaði.

**Þjöppunarlag má aldrei negla grind.**

### Gátlistinn — í þessari röð

1. **Mældu FYRIR.** Breidd, hæð, dálkafjöldi í raunstærð (980×1940, svo 412×915).
2. **Teldu reiti á móti rákum.** `row.children.length` verður að vera jafnt
   fjölda í `grid-template-columns`. Röð með 8 reiti í 9 rákum lítur *næstum*
   rétt út — og var raunveruleg villa í dag (Tæki-reitinn vantaði þótt hausinn
   væri kominn).
3. **Mældu ALLAR raðirnar.** `{52: 678}` er svar. „Ég skoðaði fyrstu röðina" er
   það ekki — fyrsta röðin var 52px meðan 60 aðrar voru 62px.
4. **Berðu saman MIÐJUR haus↔gagna, ekki vinstri brúnir.** Miðjaðir hnappar
   (`margin:0 auto`) gefa falskt jákvætt á brúnum.
5. **Prófaðu appham sérstaklega**: `document.body.classList.add('appmode')`.
6. **Staðfestu að síðan skrunist ekki lárétt.**
7. **`node tools/audit-all.cjs`** — allir verðir grænir áður en ýtt er (150 verðir 24.12.2026; leiðrétt 24.12.2026: hér stóð „15/15").

### Gögn eru sjaldnast á því formi sem þú heldur

`ars.last_skodun` heitir eins og dagsetning en er **frjáls texti** („2026-febrúar").
Fyrsta atlagan sneri við um bandstrikið eftir `.slice(0,10)` — sem klippti
„febrúar" í „febrú" og skilaði „febrú.2026" í 78px dálk. Upprunagögnin höfðu líka
broddstafalaust „oktober" og ártal án mánaðar („2025-").

**Skoðaðu raunveruleg gildi áður en þú sníður þeim stakk.** Ein leið: safnaðu
formum með `String(v).replace(/\d/g,'9')` og teldu — þá sérðu öll afbrigðin.

### Símastærðirnar eru CSS-BREYTUR — ekki hardkóði

Agnar 29.08: *„I also really want to be able to fix my page myself instead of
days trying to make code do it."* Það var réttmæt kvörtun: dálkabreiddir,
raðhæð, letur og litir bjuggu inni í tveimur JS-skrám sem byggja CSS, svo hver
smábreyting þurfti kóðalotu.

**Þær búa í `css/ars-simi-vars.css`** (60 `--ars-` breytur, mælt 24.12.2026, hér stóð 61; `css/mobile.css` hefur 0 —
leiðrétt 04.11.2026). Patch 153 og 317 lesa þær með `var(--nafn, fallback)`.

Þegar þú breytir símaútliti: **breyttu breytunni, ekki reglunni.** Þarftu nýja
stærð sem er ekki til, bættu breytu við í `css/ars-simi-vars.css` FYRST og lestu hana svo
úr JS-inu — aldrei negla tölu í pappa.

Sannreynt 29.08: tvær línubreytingar (`--ars-rad-haed: 64px`,
`--ars-nafn-dalkur: 190px`) færðu allar 678 raðirnar úr 52px í 64px og dálkinn
úr 150 í 190; taflan endurreiknaði breidd sína 818→858 sjálf. Séu línurnar
fjarlægðar fer allt í fallback-gildin. Enginn JS snertur.

### Sérvirkni: ÞRJÚ afbrigði, ekki tvö

Þetta beit þrisvar á einum degi (29.08). Reglan er ekki „notaðu !important" —
hún er að vita HVER slær hvern:

| Hver setur | Slær |
|---|---|
| Inline `!important` (`setProperty(x, v, 'important')`) | allt |
| Stílblað `!important` | venjulegan inline-stíl |
| Venjulegur inline-stíll | venjulegt stílblað |

Mælt dæmi: `m.style.paddingBottom = '455px'` skilaði **reiknuðu gildi 40px** af
því stílblað setti `!important`. Inline-stíllinn LAS 455px allan tímann.
`m.style.setProperty('padding-bottom','455px','important')` vann.

**Þess vegna dugar `element.style.x = …` ekki í þessu appi.** Sé gildið sett úr
JS og haldi ekki: staðfestu MUNINN á `el.style.x` og `getComputedStyle(el).x`
áður en þú giskar á orsök. Þeir tveir sögðu sitthvora söguna.

### ⚙ Hönnunarhamur (patch 318) — notaðu hann áður en þú skrifar CSS

Ársskoðun er með innbyggðan stillipanel: sleðar á allar símastærðirnar úr
`css/ars-simi-vars.css`, lifandi á raunverulegum gögnum, með „Afrita CSS" og
vistun í AppSettings. **Fyrir stærðarbreytingu er hann fljótari en kóði** —
og Agnar getur notað hann sjálfur, sem var allur tilgangurinn.

Skrifaðu CSS aðeins þegar breytan er ekki til. Þá bætirðu HENNI við fyrst.

## Töflur og fljótandi lög — þrjár gildrur, allar mældar 29.08.2026

**1. `width:100%` á töflu með `table-layout:fixed` LÆSIR heildarbreiddinni.**
Þá er breidd dálka núllsummuleikur: það sem einn dálkur fær taka hinir á sig, og
að breikka einn dálk getur ALDREI gert annað en að mjókka aðra. Agnar orðaði það
svona: „when I try to make them wider it just goes to the left and fuck them up."
Rétt: `width:auto` (breidd = summa dálkanna) + `min-width:100%`. Þá vex taflan til
hægri og skrunar. Lagað í `319-column-drag.js`.

**2. Í `table-layout:fixed` deila dálkar ÁN skilgreindrar breiddar jafnt því sem
eftir er.** Um leið og EINN dálkur fékk vistaða breidd varð öll taflan fixed — og
hinir sex hrundu í nákvæmlega sömu 96px með texta brotinn í miðjum orðum
(„Mosfellsbæ r"). Mælt hjá Agnari: aðeins TVEIR dálkar áttu vistaða breidd, hinir
sex voru fórnarlömb. Rétt: festa ALLA dálka á þá breidd sem þeir hafa þegar
dráttur hefst, svo aðeins sá sem dregið er í breytist.

**3. Portal-íhlutir eru UTAN rótarinnar og erfa því ekki litatóknana.**
base-ui/Radix setja valmyndir í Portal á `<body>`. Séu tóknarnir (`--popover`
o.fl.) aðeins skilgreindir á umgjörð appsins fær `bg-popover` EKKERT gildi og
valmyndin verður GEGNSÆ. Í TurboPaint sást þetta á borðavalinu, en ALLAR
portal-valmyndir voru jafn gegnsæjar — popover, dialog, tooltip. Lausn:
`body:has(.rót)` ber sömu tókna meðan síðan er á skjánum.

**4. Fljótandi takkar safnast upp á síma.** Á Sölu lágu FIMM fljótandi takkar úr
jafnmörgum patchum ofan á vöruflísunum (`#pe-pagelinks`, `#pat-launch`,
`#cg-sk-trigger`, `#_dst-btn._float`). Enginn þeirra var hluti af Sölu. Þegar
þú bætir við fljótandi takka: athugaðu hverjir eru þegar á sömu síðu.

## Sýnir sem taka yfir skjáinn ÞURFA leið til baka

`arsskodun_bilstjori_v1` (patch 317) var falinn rofi í localStorage (síðan 15.10.2026 er hann Vidmot `arsskodun.bilstjori`, eitt
val fyrir allar vélar, og sýnin ber takkann „Listi" til baka; leiðrétt 24.12.2026: hér stóð „er falinn rofi í localStorage"). Væri hann `1`
hvarf ÖLL síuröndin í Ársskoðun og Bílstjóra-sýnin tók yfir — og það var
**engin leið til baka** í viðmótinu. Agnar sat fastur og sagði: „a back button is
not hard." Hann hefur rétt fyrir sér. Sé sýn sett sem tekur yfir borð, á
útgönguleiðin að vera sýnileg í sömu sýn.

## CSS-gildrur úr lotum (15.10.–16.10.2026)

- **15.10.2026** — 15.10.2026 (lota ST ýmis verkefni): 418 slær 392 á sértækni — Staða-plötur Kerfin fá málminn úr 418; Staðirnir-haus: málmhalli á thead tr (393), ekki th; Staða-dálkur Ársskoðunar þarf eigin col fyrir GÓ og min-width á th (fixed-layout virðir aðeins min-width), Ferðanóta 190; 403: 24 px bil + 10 px inndráttur milli þjónustuspjalda; 363/432 tenglar #1d4ed8 á hvítu; Skoðun-dálkur Ár · Skoðun · Skref í 385.

- **16.10.2026** — Fjórar CSS-gildrur úr Stílstjóra-lotunni 27.08–09.09 (uppgjör 16.10): (1) js/patches/324-stilla-utlit-afgreidsla.js: vafrinn skilar el.style.boxShadow með LITINN FYRST (`rgb(…) 4px 0px 0px inset`) þótt 78 skrifi `inset 4px 0 0 <litur>` — regex á annað formið gerir ekkert þegjandi; leita að báðum formum og halda lit hvers korts, aldrei currentColor. (2) js/patches/338-sala-ars-profil-simi.js: merkis-attribut sem fleiri stök bera (`[data-co-id]` er á aðgerðastiku OG spjöldum Skjöl/Staða eftir ári/Samningur) má ekki vera eini valinn í þjöppunarreglu — út kom óbrjótanleg 3.500 px röð; skorða við ílátið. (3) js/patches/317-arsskodun-bilstjori.js: almenn klasaheiti (done/vantar/vinnslu) rákust á .vinnslu annars staðar — ný klasaheiti í nýjum pappa fá forskeyti pappans (`_bs-*`). (4) `fr`-einingar á skrunkassa leysast gegn scrollWidth, ekki sýnilegri breidd (448 → 942 px) — fastar px/minmax í skrunkössum.

- **16.10.2026** — Agnar 31.08.2026: „látt nú allt verða full wide view í símanum, tapast mjög dýrmætt pláss svona“ — á síma tekur engin spássía breidd; full breidd er reglan, ekki smekkur. Á samsettri síma-grind (Staða eftir ári, 06.09 „samt svo óreglulegt og dreift“): fast form per línu, einn fastur merkimiðadálkur og eitt hæðargildi fyrir allar flísar — flex-vafningur gefur aldrei reglu. Prófunarþjónn: responsive-craft (~/.agents/skills) var lagað staðbundið (serve-static.js:81 skar ekki query-streng, .orig til); python -m http.server 5601 reyndist stöðugri en npx serve í þeirri lotu.

- **16.10.2026** — Uppgjör lota 16.10.2026 — endurröðunar- og lagagildrur: (1) Endurröðun (403/404/405/412/413) FÆRIR upprunalega hnúta (aldrei klón/eyða) eða display:contents + CSS order þegar tveir pappar skrifa innerHTML; proxy-⋯-liður má EKKI stopPropagation — if (orig.contains(ev.target)) return; fyrst, annars fá 199/224 aldrei smellinn; .x-menu[hidden]{display:none!important} (display:flex vinnur UA-regluna); flex-basis skiptir um ás þegar foreldri fer úr röð í dálk; regex sem hreinsar emoji át „ss" úr netfangi; CSS-escape í JS \\00b7\\0020. (2) Vaktari (MutationObserver/leit) sem hlustar á AFTENGDA útgáfu svæðis eftir endurbyggingu: blokkir birtast „stundum/aldrei" → endurtenging + 2,5 s öryggispúls + retry (17.08, 129/165/296). (3) 217-theme-arsskodun-tidy faldi dálk nr. 7 með display:none!important (var Netfang, varð Heimilisfang eftir endurröðun) → rannsaka hvaða regla FJARLÆGIR reitinn, ekki bara breidd; table-layout:fixed les breidd úr hausröð og colspan ruglar nth-child → nota colgroup. (4) js/patches/401-fljotandi-rod.js: #qr-fab lá nákvæmlega ofan á #_app-nav og stal smelli; #toast (9999) BAK við botnstiku (2.147.481.001) — öll „vistað"/villuskilaboð ósýnileg í appi → toast 2.147.481.500, hnappar í dálk ofan við stiku með MÆLDRI hæð, staðsett með style.setProperty(…,important). Gluggar yfir app-krómi þurfa z-index 2.147.482.000 (audit-modal-yfir-appkrom). (5) h2 í dökkum haus fær dökkan lit þótt hausinn setji color:#fff — app.css á h1,h2,h3{color:var(--ink1)} sem vinnur erfðan lit (24.09, Verð-gluggar 410). (6) js/patches/333-app-page-zoom.js: LAEST-listi (Ársskoðun læst á eigin Sími-ham), BYRJUN-gildi (Pósthólf 0,75; Birgðir/Aksturslisti 0,75; Vörur og þjónusta 0,80), hakið „Festa þessa stærð sem sjálfgefna fyrir þessa síðu" (f:1 á þjón, pinch-out óvirkt). Kröfu yfirlit 335: kort mjórra en 820 px brotnar í 3 raðir óháð zoom. (7) Sími/Tafla/Skjá-rofi á tölvu: engin orð, 38 % ógagnsæi, 70 px, lifnar við hover (Agnar 23.09 „bara mjög lítið óljóst"). (8) 3 px litarönd ofan á Búið/Eftir/Fjöldi-spjöldum er EIGIÐ lag — Stílstjóri Agnars setur svartan border-top með !important. (9) innerHTML-samanburður við streng er ónýtur — geyma á hnút + hlustara-merki (Charlize). (10) Pinch-zoom er ekki prófanlegt í Playwright — staðfesting er Agnars á símanum. (11) Service worker skilar gömlu index.html í Playwright/dev-vafra → aflýsa SW + ?nc=; dev-þjónn deyr á EMFILE → preview_stop/start.
