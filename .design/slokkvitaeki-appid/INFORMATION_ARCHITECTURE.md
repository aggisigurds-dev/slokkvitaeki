# Information Architecture: Slökkvitæki-appið

Skrifað 24.12.2026. Mælt sama dag á lifandi síðunni (útgáfa 62d83d1), í kóðanum og í grunninum.
Engin hönnunarlýsing (DESIGN_BRIEF) er til; notendurnir hér að neðan eru lesnir úr dagbók kerfisins og sölunum.
Innsogið (Stólpi, Teya, Payday, banki) á sitt eigið skjal: `../innsog-stolpi-teya-payday/INFORMATION_ARCHITECTURE.md`.

## Niðurstaðan

Uppröðunin sem Agnar hefur stillt er í lagi á tölvu. Þrennt týnir síðum:

| # | Vandinn | Mælt 24.12.2026 | Lausnin |
|---|---|---|---|
| 1 | **Síminn fær aðra valmynd en tölvan.** Kaflaheitin og „Sjá meira" eru aðeins til frá 901 px (`391`) | Tölva 27 línur. Sími 54 línur, 2.612 px í 659 px glugga = 4 skjáir | Sömu kaflar og sama „Sjá meira" í símanum |
| 2 | **Leitin (Ctrl+K) les stikuna, ekki síðuskrána** (`56`) | 39 af 65 síðum í öppunum eru hvergi í stikunni. Af 10 heitum sem voru prófuð fundust 5 ekki: Anastasia, Dagbók, Tölvupóstar, Erindi, Kerfisskoðun | Leitin les líka `PAGES` í `261` |
| 3 | **Sama orð á mörgum stöðum** | „Afgreiðsla" er 3 síður, „Stjórnstöð" 2, „Verkstæði" 2, „Viðskiptavinir" 2 | Heitin í töflunni „Heiti" hér að neðan |

Orð Agnars 20.11.2026, í haus `56-global-search.js`: „Eg bara veit ekkert hvert allt fer eda hvar er, eg finn ekkert."
Þá voru 63 hnappar í stikunni. Nú eru þeir 67.

## Hverjir nota appið

| Hver | Hvað er gert | Mæling |
|---|---|---|
| **Afgreiðslan** (búðartölvan) | Búðarsala, tæki inn og út | 106 búðarsölur á 30 dögum |
| **Tæknimaður á bíl** | Leið dagsins, skoðun, reikningur á staðnum | 66 úttektarreikningar á 30 dögum, 72 færslur úr Bílstjóra-appinu frá 18.11. |
| **Agnar**, á síma og stórum skjá | Yfirsýn, félög, kröfur, samþykktir | 29% síðuskipta (329 af 1.128) eru á símaskjá |
| **Kerfismenn** (brunakerfi) | Skoðun brunakerfa og reikningur | 11 reikningar á 30 dögum |

**Hvar tíminn fer.** Á tölvu er helmingur síðuskipta á Fyrirtæki í þjónustu (231) og fyrirtækjaprófílnum (162), af 781 alls.
Í síma er Fyrirtæki í þjónustu líka efst (95 af 329), svo brunakerfin (37) og Þjónustuborðið (25).

> **Fyrirvari við tölurnar:** hraðamælirinn (`387`) skráir aðeins skipti sem breyta slóðinni með `hashchange`. Smellir sem fara
> um `history.replaceState` (`218`) vantar, svo Sala og Afgreiðsla eru vantaldar. Tímabil 21.09.–23.12.2026. Tæki lotna eru síuð frá.

## Site Map

Feitletrað = sést alltaf. Hitt er undir „Sjá meira" eða finnst í leit. Slóðirnar breytast ekki.

- **Nýi vefurinn** (tengill út)
- **Þjónustuborð** `#bord`
  - Flipar Agnars: Dagskrá & vikan · Afgreiðsla · Anastasia `#anastasia` · Gamli halinn · Kröfur
  - Dagbók `#dagbok` · Tilbúin verk `#tilbuin-verk` · Samþykkja `#samthykkja` · Aðalmál `#adalmal`
- Sala
  - **Sala** `#sala`
  - **Gera reikning** `#gera-rukkun`
  - **Afgreiðsla** `#afgreidsla`
  - **Verkstæði** `#verkstaedi`
  - **Vörur og þjónusta** `#vorur`
  - **Birgðir** `#birgdir`
- Þjónusta
  - **Fyrirtæki í þjónustu** `#arsskodun`
    - Fyrirtækjaprófíll `#company/<id>` (tíu flipar, þjónustufliparnir sjást aðeins hjá félagi í þeirri þjónustu)
    - Búnaðargreining `#greining/<heimilisfang, landnúmer eða kennitala>`
  - **Brunakerfi** `#brunaskra`
  - **Slökkvikerfi** `#slokkvikerfi`
  - **Úðakerfi** `#kerfi-vatnsudakerfi`
  - **Stigleiðsla** `#kerfi-stigleidsla`
  - **Skoðanir ársins** `#thjonustu-verkstaedi`
- Viðskiptavinir
  - **Rekstrarfélög** `#rekstrarfelog`
  - **Allir viðskiptavinir** `#allir-vidsk`
  - Tengiliðir `#tengilidir` · Samskiptaborð `#samskiptabord` · Fyrirtæki, yfirferð `#fyrirtaeki-yfirferd`
- Fjármál
  - **Kröfu yfirlit** `#krofu-yfirlit`
  - **Hreyfingarlisti** `#hreyfingarlisti`
  - **Drög** `#drog`
  - Kostnaður `#kostnadur` · Yfirferð greiðslna `#payrev` · Tekjur `#income` · Bókhaldsyfirlit `#bokhalds-yfirlit` · Bókhald, yfirferð `#bokhald-yfirferd` · Para reikninga `#para-reikninga`
- Akstur
  - **Leiðsögn** `#leidsogn`
  - **Bílstjóri** `#bilstjori`
  - **Aksturslisti** `#aksturslisti`
- Tilboð
  - **Tilboð og samningar** `#tilbodhub`
- Verkfæri
  - **Teikningar** `#turbopaint`
  - **QR-miði** (gluggi, engin slóð)
  - **Vasinn** `#vasinn`
  - **Öpp** `#opp`
- Póstur (undir „Sjá meira")
  - Reikninga-póstur `#reikninga-postur` · Tölvupóstar `#tolvupostar` · Erindi `#erindi` · Svar-stöð `#svarstod`
- Yfirlit og kerfi (undir „Sjá meira")
  - Markmið `#markmid` · Mælaborð `#maelabord` · Uppfærsluborð `#uppferslubord` · Aðstoðarmiðstöð `#adstod` · Bakendi `#bakendi` · Stjórnstöð (eldri) `#stjornstod`
  - Stillingar `#settings` · Mínar síður `#minar-sidur` · Reglur `#reglur`

## Navigation Model

- **Aðalvalmynd:** hliðarstikan. 27 línur sýnilegar, eins og í dag: tvær efst og svo sjö kaflar. Kaflaheitin eru þegar til á tölvu.
- **„Sjá meira":** allt sem raðast á eftir Öpp, lokað sjálfgefið (ósk Agnars 01.10.2026). Þar fá 27 línur kaflaheiti: Póstur, Fjármál, Viðskiptavinir, Yfirlit, Stillingar, Tenglar.
- **Leitin (Ctrl+K, efst í stikunni):** kortið yfir allt. Hver síða sem hægt er að opna á að finnast þar, undir heitinu sem stendur á skjánum.
- **Innan síðu:** flipar. Mest ein fliparöð á skjá. Dýpt: stika → síða → félag. Ekkert er dýpra en þrír smellir.
- **Sími:** sama skúffa, sömu kaflar, sama „Sjá meira". Áætluð hæð fer úr 4 skjáum í um 2.
- **Öppin:** botnstika með síðum hvers apps, úr sömu síðuskrá (`261`). Óbreytt.

Það sem Agnar hefur ákveðið stendur: Nýi vefurinn efst (13.10.), kerfisþjónusturnar undir Fyrirtæki í þjónustu (07.12.), Vasinn sýnilegur (03.11.), full stika en ekki mjó (22.09.).

## Content Hierarchy

### Þjónustuborð (Agnar)
1. Yfirsýnin -- peningar og staða dagsins í einni rönd
2. Flipar með fjölda þess sem bíður -- það sem þarf svar
3. Dagskrá vikunnar og punktarnir -- fast, má ekki færa
4. Morgunskýrsla, Dagbók, eldra borð -- flett upp þegar þarf

Í síma fyllir Yfirsýnin meira en fyrsta skjáinn. Hamurinn „Lína" er til og styttir hana.

### Fyrirtæki í þjónustu
1. Leit og mánaðarsía -- dagleg vinna byrjar á mánuði eða nafni
2. Listinn: félag, staða ársins, tæki -- hver er eftir
3. Aðgerð á línu: opna, skýrsla, reikningur
4. Tölur ársins

### Fyrirtækjaprófíll
1. Nafn, staða ársins og næsta aðgerð
2. Staður og samband í 2–3 dálkum
3. Þjónustuflipinn sem á við -- slökkvitæki fyrst
4. Skjöl, teikningar, byggingarupplýsingar, sérkjör

### Sala
1. Vöruvalið og leitin
2. Karfan og samtalan -- alltaf sýnileg
3. Viðskiptavinur og greiðsluleið
4. Fyrri sölur

### Kröfu yfirlit
1. Það sem er ósent eða komið fram yfir gjalddaga
2. Aðgerð á línu
3. Summur
4. Greitt og eldra

## User Flows

### Ársskoðun á félagi (algengasta leiðin)
1. Fyrirtæki í þjónustu, mánuður valinn
2. Smellt á félag → prófíll á réttum þjónustuflipa
3. Tækin yfirfarin
   - Tæki tekið á verkstæði → félagið helst í vinnslu þar til það er sótt og reikningur kominn
   - Ekkert tekið → skýrsla
4. Skýrsla → reikningur
5. Til baka á listann, **í sömu síu og á sama stað**. Mælt: 40 af skráðum skiptum eru einmitt prófíll → listi

### Búðarsala
1. Sala → vara eða leit
2. Viðskiptavinur
   - Þekktur → valinn í leit
   - Gangandi → sala án kennitölu
3. Greiðsla → kvittun

### Tæki á verkstæði
1. Afgreiðsla: tæki tekið inn, miði prentaður
2. Verkstæði: yfirfarið, hlaðið eða ónýtt
3. Tilbúið → viðskiptavinur látinn vita
4. Sótt → reikningur

### Agnar í símanum á morgnana
1. Þjónustuborð → flipinn með tölunni
2. Eitt mál í einu: samþykkja, hafna eða geyma
3. Þarf að skoða félagið → prófíll → til baka á sama mál

### „Hvar er síðan?"
1. Leitin efst í stikunni
2. Heitið slegið inn, með eða án broddstafa
   - Síðan er til → opnast. **Bilar í dag fyrir síður sem eru aðeins í öppunum**
   - Eldri útgáfa er líka til → hún stendur neðar og er merkt „eldri"

## Naming Conventions

| Hugtak | Heiti á skjá | Af hverju |
|---|---|---|
| Móttaka tækja í búð `#afgreidsla` | **Afgreiðsla** | Orðið sem afgreiðslan notar. Aðeins þessi síða má heita það |
| Flipinn „Afgreiðsla" á Þjónustuborði Agnars | **Bíður þín** | Þetta er málabiðröð, ekki búðarborð |
| Stök síða `/afgreidsla.html` | **Tilbúin verk** | Sama heiti og símasíðan `#tilbuin-verk` |
| Tæki kúnna í vinnslu `#verkstaedi` | **Verkstæði** | Óbreytt |
| Staða félaga í skoðun `#thjonustu-verkstaedi` | **Skoðanir ársins** | Var „ÞjónustuVerkstæði" en þar er ekkert verkstæði, heldur Á dagskrá / Í vinnslu / Búið |
| Þjónustusíðurnar | **Brunakerfi, Slökkvikerfi, Úðakerfi, Stigleiðsla** | Voru ýmist „-skoðun" eða „-þjónusta" |
| Öll félög `#allir-vidsk` | **Allir viðskiptavinir** | Óbreytt |
| Gamli viðskiptavinalistinn `#vidskiptavinir` | **Viðskiptavinir (eldri)** | 375 af 383 kennitölum þar eru þegar í aðalskránni (`docs/STADREYNDIR.md`) |
| Eldra yfirlit `#stjornstod` | **Stjórnstöð (eldri)** | Stjórnstöð er nú Þjónustuborð Agnars (`553`) |
| Flipinn „Kröfur" á Þjónustuborði | **Göt frá Stólpa** | Sýnir Stólpa-gloppur, ekki kröfur. Kröfur eru í Kröfu yfirliti |
| Fyrirtæki, staður, félag | **Félag** í texta, **staður** þegar kennitalan á fleiri en einn | Ein kennitala getur átt marga staði |

Aðeins heitin á skjánum breytast. Slóðir, takkar í kóða og vistaðar stillingar standa.

## Component Reuse Map

| Eining | Notuð á | Mismunur |
|---|---|---|
| Hliðarstikan (`68` röð, `171` sérsnið, `391` útlit og kaflar) | Allar síður á tölvu | Síminn á að fá sömu kafla |
| Síðuskráin `PAGES` (`261`) | Öppin, botnstikan | Leitin á að lesa hana líka |
| Leitin (`56`) | Stikan á tölvu og síma | Engin |
| Skoðunarlistinn (`385`, `window.Thjonustuskra`) | Brunakerfi, Slökkvikerfi, Úðakerfi, Stigleiðsla | Aðeins gögnin |
| Prófíllinn (`500`) | Öll félög | Þjónustuflipar eftir því hvað félagið er með |
| Dálkarnir `TVEIR` og `THRIR` (`500`) | Prófíllinn, næst önnur spjöld | 2 dálkar frá 430 px, 3 frá 760 px |

## Content Growth Plan

- **Þjónustur vaxa.** Ný þjónustutegund er röð í töflunni `kerfi` og fær línu í kaflanum Þjónusta. Verði þær fleiri en sex fara þær minnst notuðu undir eina línu, „Önnur kerfi".
- **Síður vaxa.** Úr 63 hnöppum í 67 á fimm vikum. Reglan: ný síða fer fyrst í leitina og „Sjá meira". Hún kemst í sýnilega hlutann þegar önnur víkur, svo hann haldist í 27 línum.
- **Félög og reikningar vaxa.** Listar opnast á árinu og mánuðinum sem er, með leit yfir öll árin.
- **Málin á Þjónustuborðinu vaxa.** Eldri en 14 daga fara í Gamla halann.

## URL Strategy

- Mynstur: `#<syn>` fyrir síðu, `#company/<id>`, `#sale/<num>`, `#unit/<serial>` fyrir einn hlut.
- **Mælt 24.12.2026:** 52 slóðir úr síðukortinu voru opnaðar í appinu sem þegar var opið. 48 skiluðu réttri síðu. Bílstjóri opnast sem
  eigin heilskjár og var ekki staðfestur þannig. Þrjár skiptu slóðinni en sátu eftir á fyrri síðu: `#maelabord`, `#minar-sidur` og
  `#samskiptabord`. Þær virka við ferska hleðslu og með smelli í stikunni. Orsök: `applyHash` í `218` hunsar síðu sem hefur ekki verið
  smíðuð enn, nema Leiðsögn og Rekstrarfélög.
- **Lagað sama dag (systkinaleit, 84 slóðir):** reglan í `218` á nú við allar síður, ekki tvö nöfn. Sama rót skildi skjáinn eftir auðan
  þegar appið sjálft skipti yfir á ósmíðaða síðu. Vörður: `tools/audit-sidur-til.cjs`.
- Engri slóð er breytt eða eytt: þær eru í bókamerkjum, uppsettum öppum og póstum.
- Heiti sem breytist fær nýja slóð **til viðbótar** í `ALIAS` (`218`). Dæmi: `#skodanir-arsins` → `thjonustu-verkstaedi`.
- Sía og flipi eru geymd á þjóninum, ekki í slóðinni (regla Agnars 15.10.2026).

## Röðin

1. ✔ **Leitin les síðuskrána** (`56` + `261`), gert 24.12.2026. Engin breyting á útliti. Sannreynt með heitunum tíu.
   Í sömu umferð: slóðirnar þrjár sem sitja eftir (`218`).
2. **Síminn fær kaflana og „Sjá meira"** (`391`). Sannreynt í hermi á 360, 390 og 412 px.
3. **Heitin** (tíu í töflunni). Breytir því sem allir starfsmenn sjá, svo Agnar segir já fyrst.
4. **Tilfærslur í stikunni:** Skoðanir ársins upp í Þjónustu, Birgðir upp í Sölu. Líka hans já.

### Fannst í leiðinni, óskýrt
- „Drög" sýndi 27 á tölvu en 0 í síma í hermi, í tveimur keyrslum. Orsök ÓMÆLD.
- „Google Sheet (stilla)" og „Google Drive (stilla)" standa í valmynd símans án þess að vera uppsett.
- 17 hnappar eru faldir í stikunni en leitin býður þá samt, til dæmis þrjár útgáfur af brunakerfissíðu hlið við hlið.
