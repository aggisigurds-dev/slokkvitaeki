---
name: brunaveggir-greining
description: >-
  Leiðarvísir Arnolds um að finna brunaveggi á grunnmyndum (vigur-PDF úr Ajour eða skannaðar myndir) og meta göt
  gagnvart þeim: hvaða aðferð virkar, hvernig hún er mæld á móti veggjum sem Agnar teiknaði sjálfur, hvað fór úrskeiðis
  og hvað á aldrei að gera. Lifandi skjal: hver lota sem greinir brunaveggi bætir lærdómi sínum neðst. Kveikjuorð:
  brunaveggir, finna brunaveggi, greina brunaveggi, brunahólf á teikningu, EI-veggur, EI60, EI90, EI120, steyptur
  veggur, léttur veggur, brunaveggjalag, Brunaveggir (rauðir), skraning-brunaveggir-pdf, gat í brunavegg, ekki
  brunaveggur, endurmeta punktastöðu, hinar hæðirnar.
---

# Brunaveggir af teikningu — leiðarvísir

Agnar 11.12.2026: „búa til aukalegt skill, þar sem þú glósar niður bestu leiðirnar til að gera svona hluti, býrð til
guide sem þú síðan notast við til að gangi alltaf betur og betur að gera næst.“

**Lestu þetta allt áður en þú greinir brunaveggi. Bættu lærdómnum þínum neðst áður en lotunni lýkur.**

## Hvar hlutirnir búa

| Hlutur | Staður |
|---|---|
| Greiningartólið | `kjarni` repó: `apps/slokkvitaeki/tools/skraning-brunaveggir-pdf.py` |
| Veggirnir á kortinu | `kjarni` repó: `apps/slokkvitaeki/app/kjarni/skraning/kort/brunaveggir/t<teikning_id>.json` → `{seg:[x1,y1,x2,y2,…]}` í JPEG-dílum |
| Skráning í kortið | `BRUNAVEGGIR` í `KortClient.tsx` (eitt `id: () => import(...)` á blað) |
| Það sem Agnar teiknar | `skr_verk.stillingar`: `vegglinur[id]` (rauðar), `hurdalinur[id]` (bláar = hurðaop í brunavegg), `brunaveggirFaldir[id]` (sjálfvirkir bútar sem hann strokaði út) |
| PDF og JPEG blaðanna | `luna-bridge/ajour-export/<verk>/teikningar/<fileId>.pdf` / `.jpg`; kvarði k = JPEG-breidd / `page.rect.width` |

## Reglan sem Agnar fer eftir (lærð af hans eigin teikningu, A1001 b)

Brunaveggur er veggur sem **skilur á milli ólíkra brunahólfa**:

- **Kjarnar:** stigagangur, lyfta, brunastúka (líka léttir EI-veggir í kringum brunastúku).
- **Bílageymsla:** B01…, Akbraut, Rampur, Bílageymsla.
- **Tæknirými:** Inntaksrými, Rafmagnstafla, Tæknirými.
- **Geymslur:** Geymsla, Geymslugangur.
- **Mörk við annað hús**, til dæmis veggurinn milli L168 og L170, eru brunaveggur.

**Ekki brunaveggur:**

- Útveggir (við ytri útlínu hússins).
- Veggur með geymslum báðum megin, eða bílageymslu báðum megin.
- Veggur sem hefur engin herbergjaheiti nálægt.

EI-merki (`EI60`, `EI90`, `R120/EI60` …) á vegg þýðir alltaf brunaveggur. Brunahurðarmerki (`EI30CS`, `EI60CS`,
`EI2 60-C`) þýðir að veggurinn sem hurðin situr í er brunaveggur.

## Aðferðin sem virkar (aðferð 2, 11.12.2026)

Á vigur-PDF úr Ajour (pymupdf `get_drawings()`). Skref 1–6 ná aðeins láréttum og lóðréttum veggjum; skref 7 nær
veggjum á ská.

1. **Línugerðir.**

   | Lína | Merking |
   |---|---|
   | Svört 0,85 pt | Útlína steypts veggjar |
   | Grá fylling (0,753) | Steypa (sjaldgæft) |
   | Svört 0,51 pt | Léttur veggur |
   | 0,99 pt | Málsetningar |
   | 0,28 / 0,34 pt | Smáatriði |

   **Þykktin er ekki sú sama á öllum blöðum, jafnvel í sama verki:** léttir veggir eru 0,51 pt á A1001 b en 0,43 pt á
   L170-blöðunum. Tólið les 0,40–0,55 pt. Mældu þykktirnar við nokkur göt á nýju blaði (`get_drawings()` innan 8 pt)
   áður en þú treystir mörkunum.
2. **Veggbútar.** Tvær samsíða línur sömu gerðar eru einn veggur. Fjarlægðin milli þeirra er þykktin: 3–14 pt fyrir steypu
   og 1,5–8 pt fyrir léttan vegg. Bútar á sömu línu (miðja ±2,5 pt) sameinast yfir bil allt að 37 pt (≈ 1,3 m, hurðaop).
3. **Útveggir út.** Teiknaðu alla bútana á raster og lokaðu með 5 m morfólógískri lokun. Ytri útlína stærsta flatar
   (> 2 % af síðu) er húsið. Bútar sem liggja á þeirri útlínu (0,9 m belti) eru útveggir og falla út.
4. **Hólfin báðum megin.** Skiptu hverjum steyptum bút (≥ 0,5 m) í 2 m glugga. Skjóttu geisla þvert á vegginn til hvorrar
   handar að næsta vegg (mest 6 m). Safnaðu herbergjaheitum (orð úr `get_text("words")`) í þeim reit ±1 m og flokkaðu
   heitin í kjarni / bíll / geymsla / tækni.
5. **Úrskurður.**
   - Bútur bundinn EI- eða hurðarmerki (merki innan 16 pt) heldur sér.
   - Bútur fellur út ef báðar hliðar eru bara geymsla, báðar bara bíll, eða báðar tómar.
   - Bútur fellur líka út ef önnur hliðin er tóm og hin bara geymsla.
   - Allt annað heldur sér.
   - Léttir veggir koma aðeins inn ef EI- eða hurðarmerki er við þá.
6. **Sameina við aðferð 1** (EI-merki → næsta veggflötur). Aðferð 1 heldur sér öll. Úr aðferð 2 bætast við þeir hlutar
   sem eru > 10 px frá aðferð 1 og ≥ 20 px langir.

7. **EI-merki í allar áttir** (Agnar: „EI60 EI30 EI90 lestur frá öllum áttum til að finna veggina“). Lestu
   merkin með `get_text('dict')`, þar sem hver lína hefur stefnu (`dir`), svo merki á ská lesast líka. Merki sem hefur
   engan brunavegg innan 40 px smellur á næstu svörtu veggjarlínu (0,40–0,9 pt) **í sömu stefnu og textinn** (±10°,
   innan 25 pt). Merkið smellur líka á miðlínu grárrar steypufyllingar án útlínu. Tól: `apps/slokkvitaeki/tools/skraning-brunaveggir-smella.py` í `kjarni`-repóinu
   (leiðrétt 24.12.2026: hér stóð „`tools/skraning-brunaveggir-smella.py`“).
   Þannig fundust 45° veggir brunastúkna á L170 K0. Merki í skýringarreit (hægri jaðar) og lyftuhurðir (`EI2 60-C`)
   standa eftir og eru í lagi.

**Skannað blað (engin vigurgögn), til dæmis 1. hæð:** arkitektinn litar oft brunaveggi rauða. Tólið les þá með `--rautt`:

- Litamaski r > 140, g < 110, b < 110, r − g > 60.
- Opnun 31×1 / 1×31 og lokun 15.
- Hlutar ≥ 40 px langir og ≤ 25 px þykkir.
- Skýringarreiturinn hægra megin er klipptur af.

### Skipanirnar

Keyrðar úr `apps/slokkvitaeki` í `kjarni`-repóinu; tólin eru ekki í Slökkvitæki-repóinu (mælt 24.12.2026).

```
python tools/skraning-brunaveggir-pdf.py <pdf> <teikning_id> <breidd_px>               # vigur-PDF
python tools/skraning-brunaveggir-pdf.py x <teikning_id> <breidd_px> --rautt --mynd <jpg>   # skannað
```

Tólið **neitar að skrifa yfir** `t<id>.json` sem er til nema `--yfirskrifa` fylgi.

## Mæling — alltaf á móti veggjum Agnars

Þegar Agnar hefur teiknað blað sjálfur er það sannleikurinn. Sannleikurinn er:

- (sjálfvirkir bútar sem hann faldi ekki)
- ∪ `vegglinur`
- ∪ `hurdalinur`

Bútaðu báðar hliðar í 6 px skref og mældu með 12 px vikmörkum:

- **Næmi** = hlutfall sannleikans sem greiningin nær.
- **Nákvæmni** = hlutfall greiningarinnar sem er rétt.

Mælt á A1001 b (11.12.2026):

| Aðferð | Næmi | Nákvæmni |
|---|---|---|
| Aðferð 1 (EI-merki eingöngu) | 0,61 | 0,99 |
| Allir steyptir bútar | 0,85 | 0,50 |
| Hólf með flóðfyllingu (v3) | 0,93 | 0,60 — utanhúss lak inn í bílageymsluna |
| Aðferð 2 (v4) | 0,89 | 0,80 |
| **Aðferð 1 ∪ aðferð 2** | **0,91** | **0,89** |

Ný aðferð á aðeins að fara á kortið ef hún slær þessa töflu á handteiknuðu blaði. Skráðu nýju línuna í töfluna.

## Mat á götum gagnvart brunaveggjum

Veggjasafnið er sjálfvirkir bútar (mínus faldir) ∪ `vegglinur` ∪ `hurdalinur`. Mældu fjarlægð hvers gats að næsta bút:

| Fjarlægð | Bil |
|---|---|
| ≤ 15 px | á brunavegg |
| 15–40 px | nærri |
| > 40 px | fjarri |

Lestur niðurstöðunnar:

- **Á handteiknuðu blaði** er bæði „í vali en á brunavegg“ og „utan vals og fjarri“ marktækt.
- **Á sjálfvirku blaði** er aðeins „í vali en á brunavegg“ traust. „Utan vals og fjarri“ er bráðabirgðatillaga, því
  greiningin missir um 10 % veggjanna.
- **Berðu saman við fyrri flokkun gatanna** (þungur / léttur / léttur EI / ekki á vegg). Gat flokkað „léttur EI“ sem
  lendir fjarri brunavegg bendir oftast á **vegg sem greiningin missti**, ekki á kredit.
- Göt fyrir 10.02.2026 eru utan kreditsins (vinna og efni). Teldu þau sér.

## Aldrei

- **Bættu aldrei inn með því að endurgera blað. Settu nýja búta aftast í `seg`.** Um leið og Agnar felur bút á blaði
  (sjá `brunaveggirFaldir`) eru hnit bútanna frosin. Sannreyndu eftir birtingu að hvert falið hnit sé enn í skránni.
- **Aldrei endurgera blað sem Agnar hefur yfirfarið.** `brunaveggirFaldir` vísar í nákvæm hnit bútanna, svo ný hnit láta
  falda bútana birtast aftur. A1001 b (t93) er frosið.
- **Aldrei skrifa `ekkiBv`** (valið „Ekki brunaveggur“) eða færa göt án orða Agnars. Það breytir kreditinu. Skilaðu
  tillögu sem lista í `_vinnuskjol` og spurðu einnar spurningar.
- Aldrei verð eða kredittölur í repó eða á opnu kortasíðunni.
- Aldrei treysta línuþykkt hönnuðar án mælingar á nýju blaði.

## Lærdómur — bættu við neðst

- **11.12.2026 (Heklureitur, A1001 b).**
  - EI-merkin ein og sér ná aðeins 61 % brunaveggja: flestir steyptir hólfaveggir bera ekkert merki.
  - Flóðfylling hólfa lekur gegnum hurðaop og rampa. Geislar þvert á vegg eru stöðugri.
  - Á L170 K−1 lentu margir „léttur EI“-götóttir veggir utan greiningar. Næst: skoða hvort merkið sé lengra frá veggnum
    en 16 pt á því blaði og mæla það.
  - Skannaða 1. hæðin hafði rauða brunaveggi arkitektsins, sem var fljótlegast og nákvæmast.
- **11.12.2026, litir í hliðarstiku.** Lög með lituðum hringjum þurfa `skr_log.litur`. Eitt lag: `#hex`. Fleiri: `#hex Skýring|#hex Skýring`.
  Án þess sýnir hliðarstikan bara gráan fagkassa.
- **11.12.2026, seinni umferð.**
  - Á L170 K −1 voru um 100 göt í „léttum EI-vegg“ fjarri brunaveggjum. Orsökin var 0,43 pt línuþykkt, ekki aðferðin.
    Með 0,40–0,55 pt bættust 23 bútar við og 68 af götunum lentu á vegg. Á A1001 b var árangurinn óbreyttur.
  - Mæling sem virkar: telja EI-merki án brunaveggjar innan 40 px. Fá munaðarlaus merki þýða að kortið er nær fullt.
  - Vercel-bygging getur fallið á `next/font` (Google-letur, `Cannot read properties of null`). Það er ekki kóðinn:
    tómt commit endurkeyrir bygginguna.

- **11.12.2026, þriðja umferð (villa sem ég gerði sjálf).**
  - Eitt EI-merki gildir ekki um alla línuna sem það snertir. Á L170 K −1 voru tveir léttir bútar, 1092 px og 401 px,
    merktir brunaveggir vegna merkis við annan endann. Restin lá meðfram geymslugangi, og 69 göt sem Agnar setti í
    „Ekki brunaveggur“ lentu allt í einu á „brunavegg“.
  - Áður en EI-merki gerir léttan bút að brunavegg: brjóttu bútinn við þverlínur úr PDF-inu (`get_drawings`, lóðrétt
    lína sem sker láréttan bút og öfugt) og haltu aðeins bilinu milli þverlínanna sem umlykja merkið.
  - **Prófið sem náði villunni:** eftir hverja breytingu á veggjum, teldu göt sem eru **í valinu en á brunavegg**
    (≤ 15 px) á hverju blaði. Hoppi talan, eru nýju veggirnir rangir, ekki valið. Á K −1 fór hún 70 → 12 eftir styttinguna;
    þau 12 sem eftir eru eru hurðaop í léttum vegg alveg við brunavegg.
  - Veggjasafnið í matinu verður að innihalda `hurdalinur` líka. Án þeirra færast um 20 göt á A1001 b úr „á vegg“ í „nærri“.
  - **Breyttu aldrei hnitum bútar sem er þegar á kortinu, heldur ekki til að stytta hann.** Agnar getur verið að fela
    sama bút á sama tíma. Það gerðist hér: hann faldi gömlu bútana 76 og 90 meðan styttingin fór í loftið, felunin hætti að
    passa og bútunum var skilað í upprunaleg hnit (#370). Rangan bút á kortinu lagar Agnar með strokleðrinu. Bentu honum á
    bútinn og láttu hnitin vera.
