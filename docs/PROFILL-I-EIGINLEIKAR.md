# Fyrirtækjaprófíll — hönnun I (patch 500) — eiginleikaskrá og samanburður

*09.11.2026. Rofi: `?prof=2` í slóðinni (engin vafra-geymsla; slóðin heldur honum meðan flett er; vafra-staðar-vörðurinn audit-vafrastada er grænn). Aðeins Brunastál á tölvu.*
*Aðferð: framsetning eingöngu. Patch 500 les sama DOM og gamli prófíllinn teiknar og keyrir `click()` á upprunalegu takkana
(umboð). Engin skrif, enginn nýr gagnagrunnslestur, enginn hnútur fluttur frá öðrum patch.*

## 1. Skrá yfir það sem gamli prófíllinn gerir (tekin ÁÐUR en nokkru var breytt)

| Hluti | Patch | Les | Skrifar | Staða í nýja prófílnum |
|---|---|---|---|---|
| Efsta röð: Til baka, stöðuplata, Póstafrit ✕ | 405-efsta-rod | `fyrirtaeki.er_i_thjonustu`, póststillingar | Póstafrit-rofi (405/403) | ✓ Til baka + plata í haus; Póstafrit í ⋯ (umboð) |
| Merkja mikilvægt / Endurnýja | 405, 295 | — | `_imp-toggle` (mikilvægt) | ✓ ⋯-valmynd (umboð) |
| Breyta | 91/405 | `fyrirtaeki` | `fyrirtaeki` (upprunalegi glugginn, Vista) | ✓ „Breyta" í haus (prófað: opnar sama `_pm_modal`) |
| ⋯: Þjónustusamningur, Nýtt, Taka úr/Setja í þjónustu, Eyða | 405/280/281/160 | — | þjónustustaða, nýtt-merki, eyðing (Confirm) | ✓ ⋯-valmynd (umboð → sömu handlerar og Confirm) |
| Nafn, kt, K/1819/FS, Gátt-hlekkur, rekstrarfélags-flaga | 402/363/486/175 | `.co-banner-*` | — | ✓ haus (Gátt aðeins þegar 486 teiknar hlekk) |
| Heimilisfang · sími · netfang (+N) | 363/402 | `fyrirtaeki` | — | ✓ „Staður og samband"; „+N" er umboð fyrir `_anf-takki` |
| Loftmynd (Google/Já, × , 📷) | 402/co-mynd | `bygging/<id>/google-*` | 📷 hleður upp (verkbord-files) | ✓ mynd í glugga (lesin); × / 📷 / hlekkir í gamla bannernum (▸ Breyta/bæta við) |
| Hús (hæðir, m², byggt, jarðhæð/kjallari), Einingar (stigag., íb., herb., eignir), Tæki, Aðkoma, Tengiliður, Aðkoma nánar, Kóði, Merki, Afsláttur, Lánstæki | 363/411 | `app_settings.banner_upplysingar` | sama (inline-reitir) | ✓ lesið í „Húsið"/„Þjónusta og kjör"; **breytanlegir reitir óbreyttir í gamla bannernum** (takki „Breyta / bæta við upplýsingum" sýnir hann); Lánstæki sýnt hvergi (regla) |
| Athugasemd (textarea) + Sýna allt | 411 | `app_settings` | sama | ✓ í gamla bannernum (sami takki) |
| Búnaðargreining, Teikning, Hreyfingaryfirlit, Brunaáætlun, Rýmingaráætlun, Greining fasteignar | 474/405/370/464/451 | — | — | ✓ umboð: Búnaðargreining + Hreyfingar í glugga; Opna teikningu / Nánari greining / Greining fasteignar / Rýmingaráætlun / Brunaáætlun í Teikningar-flipa |
| Samskipti (286): teljarar, Svara, Nýr póstur, Póstsaga, Meira, strip, flísar, nýjasti póstur, mikilvægt | 286/359/405 | `postur` | mikilvægt-merki, svör (póstleiðin) | ✓ óbreytt kort **(ekki þrískipt — sjá „Ekki gert")** |
| Kerfi og þjónusta (flokkar, Opna) | 450 | `kerfi_*` | — | ✓ flipar „Brunakerfisþjónusta" og „Aðrar þjónustur" |
| Fylgimyndir á hverri þjónustu: mat (Í lagi / Athugasemd) og texti við mynd, „Staðfestingarskýrsla“ og „Athugasemdaskýrsla“ (PDF) | 590 (teiknað neðst á spjaldið af `rodHtml` í 450 og efst í flipann Neyðarlýsing, `.ne-fm` í 591: sömu myndir, ekki afrit) | — | `company_attachments[fid]` á þjóni (viðhengi 111, `kind: 'annad'` + `kerfi` + `fylgi: 'mynd'\|'myndstadfesting'\|'athugasemdir'`; á mynd `mat: 'ok'\|'ath'` og `ath` um `CompanyAttachments.setFylgi`) · fatinn `samningar` | ✓ sömu spjöld; myndir fara aldrei í ár-dálka skýrslna/reikninga (111 sleppir öllu með `kerfi`) og skjalið fer hvorki í póst né gátt |
| Byggingarupplýsingar (Uppfæra, Greining fasteignar) | 468/451 | `fasteign_greining` | — | ✓ flipinn „Byggingarupplýsingar" |
| Glósur: skjöl (ritill, gátlisti, myndir, línur/rúður) og töflur (formúlur), sjálfvirk vistun + Vista | 594 | `fyrirtaeki_glosur`, fatan `glosur` | sama (útgáfuvörn: samtímabreyting verður að „(mitt eintak)“) | ✓ flipinn „Glósur“ (27.12.2026) |
| ＋ Nýr staður, + Bæta við tæki | features/404 | — | `fyrirtaeki`/`uttaeki` | ✓ flipinn „Aðrar þjónustur" |
| Hleðsluspá | 467 | `uttaeki`, skjöl | — | ✓ flipinn „Slökkvitækjaþjónusta" (sami hnútur) |
| Úttekt og skýrsla/reikningur (tækjalisti, Merkja skoðun, úttektartexti, Búa til skýrslu, verð, Klára heimsókn) | 404/412/ctc | `uttaeki`, `verkbeidnir` | allt sem fyrr | ✓ flipinn „Slökkvitækjaþjónusta" (sami hnútur) |
| Viðbótarupplýsingar (vbu) | 488 | — | — | ✓ „Slökkvitækjaþjónusta" |
| Skjöl og viðhengi (ár, skýrsla/reikningur, pörun, viðhengi, SKOÐUN-mánuður) | 403/199 | `customer_documents` | pörun, viðhengi | ✓ flipinn „Skjöl og reikningar" (sami hnútur) |
| Afslættir & verð (hópur, %, tilboðsverð) | 413 | `fyrirtaeki.afslattur_pct`, afsláttarhópar | Vista | ✓ flipinn „Sérkjör" |
| Teikningaborð (hæðaspjöld, Búnaðargreining-myndir) | 456/477/485 | `teikning_bord`, `bunadargreining` | — | ✓ flipinn „Teikningar" (sömu hnútar) |

## 2. Hver reitur í glugganum og hvaðan hann er lesinn

| Reitur | Heimild (sama og gamli prófíllinn) | Ef heimild vantar |
|---|---|---|
| Nafn / kt / merki / „Í þjónustu" | `.co-banner-name/-kt`, `.b405-plata` | — |
| Heimilisfang / sími / netfang | `.co-banner-facts` (363) | falið |
| Tengiliður | bupp-reitur „Tengiliður" (363) | falið |
| Hæðir / íbúðir / herbergi / stigagangar / m² / byggt | bupp-reitir (363, `banner_upplysingar`) | falið |
| Rekstrarfélag | flaga `[data-rf-opna]` (175) | falið |
| Afsláttur | `._bupp-afsl` (363, `fyrirtaeki.afslattur_pct`) — ekkert „á félaginu" skrifað við hann | falið ef „—" |
| Síðasta | mánuður úr `.sk-month-pill` (199) + hæsta „Yfirfarið ’ÁÁ" úr tækjalista (404) | aðeins ár ef mánuður vantar; annars falið |
| Næsta | lægsta „næsta DD/MM/ÁÁÁÁ" úr tækjalista (404) = `uttaeki.next_insp` | falið |
| Staða („Í lagi"/„N útrunnin") | **afleidd:** engin tæki með næsta < í dag ⇒ „Í lagi" | merki falið ef engin næsta-dagsetning |
| Búnaður: slökkvitæki | „N slökkvitæki" í haus tækjalista (404) | falið |
| Búnaður: brunaslöngur / reykskynjarar | flokkahausar tækjalista (aðeins ef til) | falið |
| Fyrirtækjaskrá (heimilisfang, starfsemi) | **engin heimild í prófílnum í dag** | **ÓMÆLT — falið** |
| Einingar í brunakerfi | **engin heimild** | **ÓMÆLT — falið** |
| Samningur („Í gildi") | tilraun til að lesa 403-kort reyndist óáreiðanleg (kortin bera ekki stöðu) | **fjarlægt, ekki sýnt** |

## 3. Samanburður gamalt ↔ nýtt (09.11.2026, localhost, lifandi gögn, lesið)

| Fyrirtæki | Heimilisfang/sími/netfang | Hús (hæðir/m²/stigag./íb.) | Afsláttur | Tæki | Næsta / mánuður | Niðurstaða |
|---|---|---|---|---|---|---|
| 443 Heimaleiga – Bríetartún 9-11 | = | 12 / 12.298 / 2 / 97 = | 25% = | 48 = | 01/12/2026 (DB `min(next_insp)` = 2026-12-01 ✓) · desember = | ✓ sama |
| 193 Center Hótel – Plaza (margir staðir/80 tæki í DB) | = (4 netföng +18) | 7 / – / 2 / – = | „hópur: Center Hotels" = | gamli listinn tómur við lestur ⇒ ekkert sýnt | mánuður ágúst = | ✓ sama (rekstrarfélag „Center Hótel" bætist við úr flögu) |
| 117 Hamborgara búllan (2 tæki, fá gögn) | = (aðeins netfang) | ekkert = | „—" ⇒ falið | – | – | ✓ sama, engir tómir reitir |
| 857 Heimaleiga – EA Law (úr þjónustu) | = | – | „tilboðsverð (2)" = | – | – | ✓ sama; plata „ÚR ÞJÓNUSTU" |
| 1645 Heimaleiga – Dalbrekka bílskúr | = | 8 hæðir = | 25% = | – | júlí = | ✓ sama |
| 186 Miklatorg (IKEA) | = | – | – | – | maí = | ✓ sama |

*Athugið:* tækjalisti gamla prófílsins skilaði „Engin tæki" fyrir 193/186/1645 þótt `uttaeki` hafi 80/73/16 raðir á `fyrirtaeki_id` — það er
hegðun gamla prófílsins á localhost (þekkt: listinn sækir með öðrum lykli) og nýi glugginn speglar hana. Ekki breytt hér.

## 4. Ekki gert / ósannreynt

- **Samskiptaboxið er ekki þrískipt.** Tilraun með CSS-grind á `._samskipti-card` braut núverandi uppsetningu (haus og kort eru lögð út með eigin flex/absolute); hún var dregin til baka. Núverandi Samskipti-spjald (teljarar, takkar, flísar, nýjasti póstur) er óbreytt og sýnilegt. Þrískipting krefst þess að 286 sjálfur sé aðlagaður — fyrirspurn til Agnars: má breyta 286 (eða fær 500 að teikna sitt eigið kort úr sömu gögnum)?
- **Sími (375 px) og aðrar skjástillingar:** patch 500 virkar aðeins á tölvu í Brunastáli; sími heldur gamla prófílnum.
- **Samtal-reitur (svara beint í kassanum):** ekki gerður — „Svara"-takkinn í Samskiptum er óbreyttur.
- Fyrirtækjaskrá-reitur, Rekstrarfélag fyrir fyrirtæki án flögu, einingar í brunakerfi: engin heimild, falið.
- „Skoðun — staða" er afleidd (útrunnin tæki), ekki lesin úr sérstökum reit.
- „Aðrar þjónustur" hefur enga eigin gagnalíkan í kóðanum: flipinn sýnir „Kerfi og þjónusta" (450) (sami hnútur og í Brunakerfisþjónustu) og „Nýr staður". Spurning til Agnars um hvað á að vera hér.
- Ekki prófað: vistun úr Breyta/Sérkjör/Athugasemd (engin skrif í prófi — umboð keyra sama kóða og áður), prentun, bakk-hegðun, 375 px.

## 5. Viðbót 09.11.2026 (sein): Athugasemd og regla „engu eytt"

- **Athugasemd** er ein mjó lína neðst í glugganum (✎ „Athugasemd… (vistast sjálfkrafa)"). Hún er umboð: skrifar í `.co-banner-note` og kallar á `input` svo `Companies.onBannerNoteInput(id, texti)` vistar á sama stað og áður (prófað með upptökutæki, ekkert vistað). Gamli reiturinn er áfram í bannernum.
- **Reglan „ekki eyða reitum"**: enginn reitur er fjarlægður. Hver er annaðhvort sýndur í glugga/flipa eða falinn þar til gögn eru skráð og nást þá með „Breyta / bæta við upplýsingum" (gamli bannerinn, allir reitir og takkar óbreyttir) eða í flipanum sem hann tilheyrir (kafli 1, dálkurinn „Staða"). „Samningur"-línan í glugganum var tekin út aðeins sem YFIRLITSLÍNA (óáreiðanleg lestur); samningskortin sjálf eru óbreytt í flipanum „Skjöl og reikningar".

## 6. Lokaumferð 10.11.2026 (allt á bak við `?prof=2`)

| Hluti | Hvað | Hvernig prófað |
|---|---|---|
| Tækjatölur eftir tegund | „Slökkvitæki 73 / Duft 15 · CO₂ 58" eins og gamli listinn | 117, 186, 443 á localhost |
| **Samskiptabox þrískipt** | `#p2-samsk`: teljarar + takkar \| samtal (flipar Samtal / Allar færslur / Vinnusaga, nýjasti póstur í tveimur línum, ljós miðja) \| Yfirlit samskipta (+ merki í póstsögu). Allir takkar eru umboð fyrir 286 (`._skx-svara`, `._skx-nyr`, `._ssk-toggle`, `._ssk-mark`, `._smx-imp`, `b411-samsk-meira`). Gamla Samskipti-kortið er falið en lifir; „Póstsaga"/„Allar færslur"/„Meira" sýna það. | smellt á Póstsaga / Samtal / Allar færslur / Svara (opnar `_rp-modal`, ekkert sent) |
| **Sími (375 px)** | gámafyrirspurn `@container p2c (max-width:760px)` + `@media (max-width:900px)`; allt í einum dálki, flipar skruna lárétt, snertimörk ≥ 44 px | 375 px í Chrome: engin lárétt skrun (scrollWidth 375), haus/gluggi/Samskipti lesin á skjámynd |
| **Aðrar þjónustur** | `#p2-adrar`: línur úr „Kerfi og þjónusta" (450: heiti · krafa · hver þjónar · ástand) án slökkvitækja/brunakerfis; „+ Bæta við þjónustu..." opnar Kerfi og þjónusta (`[data-kt=opna]`) þar sem kerfi eru skráð. Engin ný gagnalíkön, engir dálkar fyrir samning/síðast/næst (engin heimild). | smellt á takkann (aria-expanded=true) |
| Röðun | `#companies-main.p2` er flex-dálkur og `order` raðar kaflana — enginn hnútur fluttur (reglan um tvo pabba) | allir 7 flipar: rétt sýnilegir kaflar í réttri röð |

**Gildra sem fannst (skráð svo hún bíti ekki aftur):** `js/patches/00-legacy.js` bætir stöðuvali (Active / Í geymslu / Í lagi …) við *hverja* `<table>` með „Staða"-dálk og lykill = fyrsti reitur — og það val SKRIFAR í `uttaeki.status` (`.eq('serial', <fyrsti reitur>)`). Fyrsta útgáfa „Aðrar þjónustur" var `<table>` og fékk slíkt val á hverja röð (Slöngukefli o.s.frv.). Lagað: engin `<table>` og dálkurinn heitir „Ástand". **Ný síða sem notar `<table>` með „Staða"-hausnum í prófílnum fær sama val.**
Líka: `.pill` er app-víður klasi (grár); okkar flögur heita `p2-pl`.

**Ekki gert / ósannreynt:** vistun úr reitum (engin skrif í prófi); athugasemdarlína prófuð með upptökutæki, ekki raunvistun; ekki skoðað í raun-S26 (aðeins 375 px Chrome + 980 px með viewmode=mobile); Brunakerfisþjónusta-flipinn sýnir enn aðeins „Kerfi og þjónusta"-kaflann; „Vinnusaga"-flipinn sýnir gamla kortið (engin sérstök vinnusöguheimild fundin).

## 7. Yfirferð allrar lotunnar 10.11.2026 (kvöld) — sannreynt og endurbætt

Sannreynt: lifandi búntið (`build.json` e0b937a) inniheldur patch 500 með Samskiptaboxi, síma-CSS og Aðrar þjónustur.
Lifandi síðan sjálf var EKKI smellprófuð (krefst innskráningar); allt hér að neðan er localhost gegn lifandi gagnagrunni, lesið.

| Fannst | Lagað |
|---|---|
| Flatarmál með aukastaf varð „6.585.6 m²" (192) | `tugir()` → „6.585,6 m²" |
| „Slanga 18" (207) taldist með slökkvitækjum (regex þekkti bara „slöng") | slöngur sér: „Slökkvitæki 44 (Léttvatn 43 · CO₂ 1)" + „Brunaslöngur 18" |
| Þjónustuflipar 274 (`#_sks-tabs`: Slökkvitæki / Brunakerfi) og `#_sks-bru` voru ómerktir → sáust neðst í ÖLLUM flipum, og Brunakerfisþjónusta sýndi ekki brunakerfið | merktir; flipinn Brunakerfisþjónusta smellir á „bru" og sýnir `#_sks-bru`; smellur í `#_sks-tabs` samstillir okkar flipa |
| „Brunakerfi" vantaði í Búnað í þjónustu | lesið úr `._sks-tu` (t.d. „Brunaviðvörunarkerfi · skoðað 30/09/2025", einingar ef 274 birtir þær) |
| Athugasemd var einnar línu `<input>` — hefði flatt út línuskil í fjöllínu-athugasemd við fyrstu breytingu | `<textarea>` sem vex upp í 5 línur; línuskil haldast (prófað með upptökutæki) |
| Gamli prófíllinn sást í allt að 600 ms áður en sá nýi tók við | krókur í 462 (`SKREF '500'`): 0 af 400 römmum sýna gamla bannerinn; CLS eftir opnun 0,184 (gamli: 0,213) |
| `lesa()` notaði `innerText` (þvingar útlitsreikning) á 600 ms fresti | `textContent`; tifið sleppir þegar flipinn er falinn |
| Flipateljari | „Aðrar þjónustur" fær fjölda lína |

Staðfest óbreytt: rofinn af ⇒ gamli prófíllinn; 7 flipar rétt; Samskipti (Póstsaga/Samtal/Svara opnar `_rp-modal`); 375 px og
980 px viewmode=mobile án láréttrar skrunar; engar JS-villur.
„Næst 14/01/2027" úr hönnunarskjámyndinni finnst EKKI í `uttaeki.next_insp` fyrir 443 (lægsta = 01/12/2026) — glugginn sýnir 01/12/2026.

## 8. Hönnun A í Brunastáli (19.11.2026), sem Agnar valdi („Ju smidadu þetta“)

Hönnunin er á Design-strigaborðinu „Fyrirtækjaprófíll J“, artboard `Hugmynd-A.dc.html`. Áfram er þetta eingöngu framsetning: ekkert er skrifað og allt er lesið úr DOM gamla prófílsins.

| Hluti | Heimild (DOM) |
|---|---|
| Haus: brunakerfismerki (rautt ef árleg skoðun er fram yfir) | 274 `._sks-tab[data-flipi="bru"] ._sks-tu` („skoðað DD/MM/YYYY“). Dagar fram yfir = í dag − (síðast + 1 ár) |
| `#p2-kpi` Slökkvitæki: fjöldi og súla eftir tegund og stærð | 404 `.ut-row .ut-t` (slöngur og reykskynjarar taldir sér) |
| Slöngur / reyk | sömu línur. Ef 0 er staðan tekin úr þjónustulista 450 (kefli, reykskynjarar). Ef kt450 nefnir „N reykskynjarar“ (á teikningu) er sú tala sýnd |
| Brunakerfi | eins og haus-merkið. Kassinn birtist aðeins ef kerfið er skráð |
| Síðasta úttekt | 403 `.b403-hreyf .b403-skjal-lina.hreyf` (fyrsta Úttekt með upphæð), „Greitt“ = `.s-greitt` eða textinn |
| Viðskipti {í fyrra} | sömu línur, árið í fyrra, skipt Slt/Bk eftir `.teg`. „alls“ er `.b403-hint` sem passar við `^[\d.]+ kr$` |
| Skjöl | 403 `.b403-skyring` (Komin / Í vinnslu / Vantar + „· N skjöl“) |
| Samskipti | 286, eins og fyrr. Grænn rammi = ekkert ósvarað, gulur = „Svar bíður“ |
| Gluggi: Húsið | prófílborðinn (`h`), annars 468 `[data-bs="buk"]` `data-html` `.ssp-lina` |
| Á staðnum | teikningar = fjöldi `._bupp-teikn`. Búnaðargr. = 477 `[data-bgm="undir"]`. Séruppdr. = summa `fjoldi` í `._serupp[data-sig]`. Notkun = 450 `.ssp-plata[title="Notkunarflokkur"]` |
| Stór mynd (2 raðir) + Búnaðargreining + **Teikningar** (rauður) | Teikningar kemur í stað Hreyfinga. Hreyfingaryfirlit er í ⋯ (`._hy-takki`) |
| Athugasemd | 2 línur undir dálkunum þremur, inni í glugganum. „Allir reitir“ opnar gamla borðann |

Prófað staðbundið 19.11.2026 (skrif hleruð) á 192, 443, 117 og 186. Tölurnar stemma við gamla prófílinn (38 tæki 31/5/2, úttekt 189.054, 2025 565.754 = 114.452 + 451.302, skjöl 13/18). Engar JS-villur komu upp og allir takkar eru til. Á síma (375 px) er engin lárétt skrun og kassarnir raðast í tvo dálka. Án `?prof=2` er prófíllinn óbreyttur.

## 9. Sjálfgefið fyrir alla (19.11.2026)

Agnar sagði 19.11.2026: „keyra þessa breytingu á allt“ … „allir sem eru skráðir inn sem viðskiptavinur“.
- `erKveikt()` er nú satt nema slóðin beri `?prof=1`. ⋯ → „Skipta yfir í gamla útlitið“ setur `?prof=1`, og það helst á meðan flett er í appinu. Ekkert er geymt í vafranum.
- Brunakerfi (147) og Ársskoðun (153) opna `_openCompanySafe` og fá því nýja prófílinn sjálfkrafa.
- Allir viðskiptavinir, gagnagæðaborðinn og leiðsögnin (157/159/161) kölluðu á `VidskDetail.show` (viðskiptavinasíðuna, 158). Patch 500 beinir því falli á `_openCompanySafe`. Upprunalega fallið er geymt og opnast úr ⋯ → „Viðskiptavinasíða (eldri)“, því þar eru áskriftartakkarnir (Fyrirtækjaþjónusta/Brunakerfi). Engu var eytt.
- Prófað staðbundið á 11 handahófskenndum félögum, þar af 2 utan þjónustu: engar JS-villur, allir 7 flipar og lárétt skrun 0. Líka prófað: Allir viðskiptavinir → röð → „Opna kúnna-síðu“ → nýi prófíllinn → ⋯ → eldri síða.

## 8. Skrá í þjónustu (28.11.2026, ósk Agnars: „skráð í þjónustu inn á company profile brunakerfis og síðan rest undir aðrar þjónustur")

Allt í `js/patches/450-kerfi-thjonusta.js`; skiptingin eftir flipa er CSS á `#companies-main[data-p2tab]` (500) — enginn hnútur fluttur, ræman áfram ÓSÍUÐ í DOM því 500 les hana til að telja „Aðrar þjónustur". Gamli prófíllinn (`?prof=1`, enginn `data-p2tab`) er óbreyttur.

| Flipi | Hvað sést | Skráning |
|---|---|---|
| Brunakerfisþjónusta | aðeins röðin „Brunaviðvörunarkerfi" (sést alltaf, líka án kröfu), spjaldið opið sjálfgefið, samtala aðeins fyrir hana | haus: **+ Skrá í brunakerfisþjónustu** → `AppSettings.brunakerfi_customers[fid] = { unit_count: 0, inspect_month: 0, co_id }` (sama snið og „+ Bæta við fyrirtæki" í 147, EITT félag í vistun, lesið til baka) og `stadur_kerfi` Brunaviðvörunarkerfi = já + okkar |
| Aðrar þjónustur | öll kerfi nema Brunaviðvörunarkerfi (Slökkvitæki neðst — enginn reitur týnist), opið sjálfgefið | á hverri röð **+ Skrá í þjónustu hjá okkur** (`til_stadar=ja`, `thjonustuadili=okkar`) / **Taka úr þjónustu** (aðeins þjónustuaðili núllaður) |

- **Taka úr** í hausnum birtist aðeins á ósnertri nýskráningu (engar einingar, mánuður né athugasemdir) — færsla með gögnum er fjarlægð á Brunakerfi-yfirlitinu (147), svo ekkert tapast.
- **Gildra (153:562–564):** virk brunakerfisáskrift trompar afskráningu úr slökkvitækjaþjónustu. Skrái maður félag sem var tekið úr þjónustu setur það það aftur á Ársskoðunarlistann — hausinn spyr (confirm) áður.
- Prófað staðbundið (`profun-thjonn.cjs`: skrár úr greininni + `/api/*` áframsent) gegn lifandi gögnum á Downtown Reykjavík Apartments (#490) með HLERUÐUM skrifum (`AppSettings.save`, `Flokkun.vistaKerfi`, öll önnur POST á supabase blokkuð): sendar hleðslur eins og 147 býr til, haus/röð/samtala uppfærast, Taka úr snýr við, `?prof=1` óbreytt, 375 px án láréttrar skrunar. Raunskrif í framleiðslugrunn voru EKKI prófuð.

**30.12.2026 (Agnar):** samningstakkarnir (550) undir nafninu eru farnir í ⋯-valmyndina („Samningur · staða · þjónusta“). Röðin haus → spjöld → húsið → samskipti → flipar er föst með `order … !important` í 500.
