# Upplýsingaskipan: Slökkvitækja-appið

Skrifað 28.12.2026. Byggt á `.claude/sidukort.json` (138 síður, lesið sama dag) og aðalvalmyndinni í `index.html`.
Þetta er **kort af stöðunni og tillaga**. Engu hefur verið breytt í appinu. Ekkert hönnunarskjal (`DESIGN_BRIEF.md`) lá fyrir,
og Agnar var ekki spurður spurninganna fimm í verkferlinu; svörin hér að neðan eru lesin úr gögnunum og merkt sem ályktun.

## Staðan í tölum (mælt 28.12.2026)

| Tegund | Fjöldi | Hvað það er |
|---|---|---|
| Sýn inni í appinu (`#heiti`) | 79 | Skipt með `App.switchView` |
| Innfelld Brunahólfs-síða (`br-*`) | 27 | iframe á brunaholf.netlify.app |
| Stök síða (`/heiti.html`, `/gatt/`) | 17 | Eigin skrá, eigin hleðsla |
| Símaapp (`/app/<heiti>/`) | 13 | Sama skel, valdar síður |
| Innfelld Kjarna-síða | 2 | iframe á kjarni.vercel.app |

Engin síða í kortinu á sér foreldri (`yfir` er tómt á öllum 138). Skipanin er því flöt: 138 jafnsettir staðir.
Aðalvalmyndin í `index.html` ber 8 þeirra í þremur köflum (Dagleg vinna, Skrár, Birgðir); hinar nást um Þjónustuborðið,
öppin, flýtileiðir og beina slóð.

## Síðukort (tillaga að flokkun, sex svið)

Flokkarnir eru tillaga. Slóðirnar eru þær sem eru í notkun í dag og breytast ekki.

- **1. Dagurinn** (það sem Agnar opnar fyrst)
  - Þjónustuborð `#bord` (Stjórnstöð: Dagskrá, Afgreiðsla, Gamli halinn)
  - Tilbúin verk `#tilbuin-verk` · Afgreiðsla `/afgreidsla.html`
  - Aðalmál `#adalmal` · Samþykkja `#samthykkja` · Staðan `#stadan` · Mælaborð `#maelabord`
  - Vasinn `#vasinn` · Dagbók `#dagbok`
- **2. Viðskiptavinir**
  - Fyrirtæki í þjónustu `#arsskodun` · Allir viðskiptavinir `#allir-vidsk`
  - Fyrirtækjaprófíll `#company/<id>` (`#vidsk-detail`)
  - Rekstrarfélög `#rekstrarfelog` · Tengiliðir `#tengilidir` · Samskiptaborð `#samskiptabord`
  - Hunter `#hunter` · Sameining `#sameining` · Fyrirtæki · yfirferð `#fyrirtaeki-yfirferd`
- **3. Þjónusta og vettvangur**
  - Afgreiðsla (búð) `#counter` · Verkstæði `#workshop` · Þjónustutæki `#field`
  - Bílstjóri `#bilstjori` · Aksturslisti `#aksturslisti` · Leiðsögn `#leidsogn` · Akstursdagbók
  - Þjónustuverk `#thjonustuverk` · ÞjónustuVerkstæði `#thjonustu-verkstaedi` · Móttaka `#mottaka` · Beiðnir `#beidnir`
  - Kerfin fjögur: Brunakerfi `#brunakerfi`, `#brunaskra` · Slökkvikerfi `#slokkvikerfi` · Úðakerfi `#kerfi-vatnsudakerfi` · Stigleiðsla `#kerfi-stigleidsla` · Kerfisskoðun `#kerfisskodun`
  - Teikningar `#turbopaint` · Brunaáætlun `/brunaaaetlun/` · Rýmingaráætlun `/rymingaraetlun/`
- **4. Sala og reikningar**
  - Gera reikning `#gera-rukkun` · Sala `#sala` · Drög `#drog` · Tilboð `#tilbod`, `#tilbodhub` · Samningar `#samningar`
  - Kröfu yfirlit `#krofu-yfirlit` · Hreyfingarlisti `#hreyfingarlisti` · Aldursgreining `#aging-report`
  - Bókhald `#bokhalds-yfirlit` · Bókhald · yfirferð `#bokhald-yfirferd` · Yfirferð greiðslna `#payrev` · Kreditfæra
  - Tekjur `#income` · Söluyfirlit `#soluyfirlit` · Kostnaður `#kostnadur`
  - Vörur `#vorur` · Birgðir `#birgdir` · Lánstæki `#lanstaeki` · Geymsla `#geymsla`
- **5. Póstur og svör**
  - Anastasia `#anastasia` · Tölvupóstar `#tolvupostar` · Erindi `#erindi` · Þjónustuver póstar `#thjonustuver-postar`
  - Reikninga-póstur `#reikninga-postur` · Svar-stöð `#svarstod` · Póstsvörun `/postsvorun.html`
- **6. Kerfið**
  - Stillingar `#settings` · Kerfi `#kerfi` · Bakendi `#bakendi` · Reglur `#reglur` · Aðstoðarmiðstöð `#adstod`
  - Öpp (stýriborð) `#opp` · Uppfærsluborð `#uppferslubord` · Útlitsvinnustofa `/utlitsvinnustofa.html`
- **Utan appsins, fyrir kúnna:** Þjónustugátt `/gatt/?c=<slug>` · Tilkynna `/gatt/q/?t=<qr>` · stuttslóðir `/g/:slug` · Vefverslun `/vefverslun/`
- **Brunahólf (27 innfelldar síður):** eiga heima í Brunahólfs-appinu `/app/brunaholf/` og `/app/fjarmal/`, ekki í aðalvalmynd Slökkvitækja.

## Leiðsögn

- **Aðalleiðsögn í dag:** vinstri stika, 8 atriði í þremur köflum. **Tillaga:** sex svið að ofan, mest 7 atriði sýnileg í hverju.
- **Önnur leiðsögn:** flipar innan síðu (Stjórnstöð hefur þrjá, fyrirtækjaprófíll sjö).
- **Hjálparleiðsögn:** leit, „hver er við vélina", Stillingar, Öpp.
- **Sími:** öppin 13 (`/app/<heiti>/`) eru leiðsögnin; hvert app sýnir aðeins sínar síður í botnstiku. Bakk er í þremur lögum (sjá agent `bord-flettur`).

## Forgangur efnis

### Þjónustuborð (ályktun: hér ver Agnar mestum tíma)
1. Yfirsýnarröndin: tekjur og það sem er á leiðinni inn.
2. Dagskráin og punktarnir 4×3 (heilagt, Agnar 07.12.2026).
3. Afgreiðsla: eitt mál í einu.
4. Gamli halinn: aðeins til lestrar.

### Fyrirtækjaprófíll
1. Borðinn: nafn, kennitala, staða þjónustu, perur ársins.
2. Skýrsla og reikningur ársins (parið).
3. Tæki og kerfi staðarins.
4. Samskipti, skjöl, teikningar.

### Fyrirtæki í þjónustu
1. Hverjir eru eftir á árinu (sía á mánuð).
2. Perur hvers staðar: skýrsla, reikningur, sent.
3. Fjöldi og samtölur.

## Notendaleiðir

### Ársskoðun frá vettvangi til reiknings
1. Bílstjóri opnar stað í leið dagsins.
2. Merkir heimsókn „Í vinnslu" (býr ekki til skýrslu).
3. Skýrsla fyllt í Skýrslu-stöð.
   - Tækjafjöldi stemmir við tækjaskrá → áfram.
   - Stemmir ekki → Natalie/Sara-borðið.
4. Reikningur útbúinn í Gera reikning og stendur ósendur í Kröfu yfirliti.
5. Agnar sendir.

### Póstur frá kúnna
1. Póstur lendir í Anastasiu, flokkaður.
2. Drög verða til eftir kennslu Agnars.
3. Drögin fara í Tilbúin verk.
4. Agnar ýtir á senda.

### Morgunn Agnars
1. Þjónustuborð opnast á Dagskrá.
2. Morgunráðin (mest tíu).
3. Afgreiðsla: forgangsmál og skilaboð, eitt í einu.

## Heiti

| Hugtak | Heiti í viðmóti | Athugasemd |
|---|---|---|
| Staður (kt + stadur_nr) | Fyrirtæki | Sama orð er notað um greiðanda; „Staður" væri skýrara þar sem átt er við hús |
| Afgreiðsla | Afgreiðsla | **Þrír staðir bera heitið:** búðin `#counter`, `/afgreidsla.html` og flipinn í Stjórnstöð |
| Þjónustuborð | Þjónustuborð | Þrír staðir: `#bord`, eldra `#thjonustubord`, appið `/app/verkefni/` |
| Kröfu yfirlit | Kröfu yfirlit | Tvö: Slökkvitæki `#krofu-yfirlit` og Brunahólf `br-krofuyfirlit` |
| Hreyfingar | Hreyfingarlisti / Hreyfingaryfirlit | Fjórir staðir með tveimur heitum |
| Viðskiptavinir | Fyrirtæki (skrá) / Allir viðskiptavinir / Viðskiptavinir / Kúnnaskrá | Fjórar skrár yfir sama fólkið |

## Sameiginlegir hlutar

| Hluti | Notaður á | Munur |
|---|---|---|
| Vinstri stika (`vnav-btn`) | Öllum sýnum í tölvu | Falin í öppum |
| App-skelin (261, 316, 354) | 13 öppum | Hvert app velur síður |
| iframe-rammi `br-*` | 27 Brunahólfs-síðum | `?embed=1` felur haus Brunahólfs |
| Stálspjald (Brunastál C) | Nýrri síðum | Eldri síður bera eldra útlit |

## Vöxtur

- **Vex:** viðskiptavinir (650 staðir í heilleikayfirliti 27.12.2026), mál á Þjónustuborði, póstur, skjöl. Þar þarf síu, leit og „eldra en 14 daga" bunka.
- **Vex ekki:** kerfin (röð í töflunni `kerfi`), stillingar, reglur.
- **Ný þjónustutegund** á að verða röð í `kerfi` og síða af gerðinni `#kerfi-<heiti>`, ekki ný sérsmíðuð síða.

## Slóðir

- Mynstur: `#<sýn>` innan appsins, `#company/<id>` fyrir stað, `/app/<heiti>/` fyrir símaapp.
- Breytilegt: `<id>` staðar, `<slug>` gáttar, `<qr>` í Tilkynna.
- Síur og röðun fara á þjóninn (AppSettings), ekki í slóðina (regla 15.10.2026).
- Slóðum er ekki breytt þótt síða færist milli sviða.

## Það sem kortið sýnir að mætti laga (í forgangsröð)

1. **Sama heiti á mörgum stöðum** (Afgreiðsla ×3, Þjónustuborð ×3): velja eitt heiti á hvern stað.
2. **Fjórar viðskiptavinaskrár:** ákveða hver er aðalskráin og vísa hinum þangað.
3. **Eldri útgáfur enn á kortinu:** `#thjonustubord` (eldra), `#brunakerfi-yfirlit` (eldra), gamla kúnnagáttin v1. Hvort þær megi fara er ákvörðun Agnars.
4. **Engin stigskipting skráð:** fylla `yfir` í síðukortinu eftir sviðunum sex, svo leiðarvísir og valmynd lesi sama kort.
