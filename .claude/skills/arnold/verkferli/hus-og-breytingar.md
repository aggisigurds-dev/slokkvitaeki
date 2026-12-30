# Hús og breytingar: lofthæð, milliloft, brunaveggir í EI 90, innkeyrsluhurðir og 3D

Agnar 25.12.2026: „Vantar þar líka helst lofthæðina og svona hálfgert 3d af húsinu … smíða milliloft og breyta brunaveggjum í
ei90" · „bara sér ham í turboprint" · „Vista þessa vinnuaðferð, þrepin hvernig þetta er gert".

**Hvenær:** breyta á húsi eða notkun þess (verkstæði, lager, milliloft, nýjar innkeyrsluhurðir, hærri brunaflokkur) og spurt er
hvað kemst fyrir, hvað þarf að breytast og hvernig það lítur út. **Hvar:** hamurinn „Hús og breytingar" í TurboPaint, aldrei í
Teikning-glugga Slökkvitækja. Kóðinn: `docs/turbopaint-husgerd.md` í kjarna.

**Skil:** hlekkur á borðið, 3D-mynd og stutt svar. Fyrst það sem getur stöðvað verkið, svo hvað kemst fyrir, svo hvað þarf að gera.

## Þrepin

### 1. Finndu húsið og öll blöðin
Heimilisfang → landnúmer → aðaluppdrættir (`finna-teikningar.md`). Ein grunnmynd dugar ekki. Þú þarft:

| Blað | Gefur |
|---|---|
| Grunnmynd hæðar | veggi, ása, hurðir, EI-merkingar, palla („milliflötur") |
| **Snið** | salarhæð við vegg og í mæni, þykkt þaks, bita, gólf 2. hæðar |
| **Útlit** | hvaða súlubil eru lokuð og hvar hurðir eru, með hæð þeirra |
| Skráningartafla | m² og salarhæð hvers rýmis, til að prófa mælinguna |
| Byggingarlýsing | brunahólf í m², brunaálag, hvað er steypt, burðarvirki |
| Afstöðumynd | lóðarmörk, bílastæði og athafnasvæði fyrir framan hurðir |

Taktu nýjustu **samþykktu** útgáfu og staðfestu að blaðið eigi við rétt hús og réttan matshluta.

### 2. Leitaðu fyrst að því sem getur stöðvað verkið
Lestu samþykkta brunahönnun áður en þú mælir nokkuð. Banni hún notkunina eða miði við lægra brunaálag er **ný brunahönnun fyrsta
skrefið** og það fer efst í svarið. Athugaðu líka hvort önnur greining er þegar til í Viðhengjum fyrirtækisins og í `bunadargreining`.

### 3. Salarhæð er ekki lofthæð
- **Salarhæð** (skráningartafla, snið) er frá gólfi að efri brún þaks eða næsta gólfs.
- **Frí hæð** er það sem er eftir þegar þykkt þaksins er dregin frá, og **undir bitum** er hún enn minni.
- Í risþaki er hún misjöfn eftir stað. Gefðu bilið frá vegg að mæni, og hæð undir efri hæð sér.
- Biti sem stendur á súlu á miðri leið hefur þrjár hæðir: við vegg, við súlu og í mæni.

### 4. Mældu í metrum frá ásum hússins
- Veldu núllpunkt þar sem fyrsti ás sker neðstu línu. `x` er til hægri, `d` upp blaðið.
- Mældu kvarðann á málkeðju **þvers og langs hvorn í sínu lagi**. Skönnuð blöð eru oft teygð í aðra áttina.
- Prófaðu mælinguna: flatarmál rýmisins á borðinu á að vera innan við 1 % frá byggingarlýsingu eða skráningartöflu.
- Skrifaðu niður hvaða átt snýr hvert, svo „suðurhlið" sé rétt.

### 5. Afmarkaðu rýmið og veldu brunaálag
- **Staðfestu afmörkunina áður en þú raðar nokkru.** Sendu grunnmyndina með litaðri útlínu og m² tölu og fáðu já. Merki eigandinn
  svæðið sjálfur: reiknaðu litaða fletina á ásunum og berðu saman við m² töluna sem fylgir. Stemmi þau innan 1 % er útlínan rétt.
- Dragðu útlínu brunahólfsins eftir **miðjum veggjum** og taktu alla afkima með.
- Gáðu að **brunatjöldum og rennihurðum inni í rýminu**. Eitt rými á blaði getur verið tvö brunahólf í dag.
- Brunaálag ræður öllu: undir 800, 800–1.600 eða yfir 1.600 MJ/m². Dekkjalager fer fljótt yfir 800.

### 6. Brunaveggir
- Merktu hvern vegg með flokki í dag og eftir breytingu. Teldu metra **og** m² upp í þak.
- **Veggur þarf að ná út að ystu klæðningu þaks og útveggjar** (9.6.11). Þar sem efri hæð er yfir rýminu hættir hann undir henni, og
  þá þarf **gólfið sjálft** flokkinn (REI) og líka veggurinn ofan á hæðinni.
- **Hurðir í vegg fá sama flokk og veggurinn** (9.6.13). EI 60-hurð í EI 90-vegg gengur ekki.
- **Burður fylgir** (9.9.2): súla eða biti sem heldur veggnum má ekki hafa lægri kröfu en veggurinn.

**Hvernig vegg er komið úr EI 60 í EI 90** (spurt var „hvað þarf að gera"; lesið í heimildum 25.12.2026):
- **EI 60 á teikningu segir ekki úr hverju veggurinn er.** Opnaðu hann fyrst á einum stað. Engin heimild fannst sem segir „EI 60 og eitt lag
  í viðbót er EI 90". Leiðirnar eru tvær: fleiri lög báðum megin eftir vottuðu kerfi (þá þarf að komast að hinum megin), eða sjálfstæður
  veggur þétt við, sem er settur upp frá annarri hliðinni og flokkaður fyrir eldi frá báðum (skaftveggur).
- **EI 60 þýðir ekki tvöföld grind.** Tvær venjulegar 13 mm plötur hvorum megin á **einfaldri** grind eru EI 60 hjá Norgips og Gyproc, með eða
  án ullar. Þrjár venjulegar á einfaldri grind eru hvergi skjalfestar sem EI 90; eldvarnarplata í ytra laginu með steinull í grindinni er það.
  Taflan með gerðum og heimildum er hjá Johnny: `kjarni/.claude/skills/apex-constructions/SKILL.md`.
- **Þykktin segir hvor grindin er.** 12 til 15 cm er einföld, 19 cm eða meira líklega tvöföld. Hún fæst í hurðarkarmi á mínútu, án þess að opna
  neitt, og stundum er hún málsett á eldra blaði.
- **F30, F60 og F90 eru þýskir flokkar, EI er norrænn.** Berðu þá aldrei saman í svari. Það var gert einu sinni og Agnar dró af því að veggirnir
  hlytu að vera á tvöfaldri grind.
- **Hæðin ræður kerfinu.** Vottun fellur úr gildi utan við skilyrði sín (leiðbeiningar HMS við 9.6.11). Dæmin í 153.BR1 gilda að 3,0 m og norrænu
  handbækurnar að 5 til 6 m. Mesta hæð grindar í töflu er styrkur hennar, ekki brunaprófuð hæð: það eru tveir dálkar.
  Spurðu alltaf um flokkunarskýrslu (EN 13501-2) fyrir raunhæðina. Í bæklingi og í yfirlýsingu um nothæfi (DoP) getur staðið sitt hvor flokkurinn.
- **Við þak úr stálsamlokueiningum án brunamótstöðu:** klæða neðan á þakið 60 cm hvoru megin við EI 60-vegg og **120 cm við EI 90**
  (mynd 5 í leiðbeiningum HMS við 9.6.11). Teldu metrana og margfaldaðu með 2,4. Brunahönnuður þarf að rökstyðja PIR-þak sérstaklega.
- **Hurðir:** sami flokkur og veggurinn, en einu þrepi lægra má rökstyðja í brunahönnun þegar hinum megin er gangur eða rými með lágu brunaálagi.
  Lestu fyrst hvað samþykkta brunahönnun hússins leyfir þegar.
- Teldu líka upp gólf yfir rýminu, límtré í og yfir veggnum, lagnagöt og op í útvegg næst veggnum (9.6.26).

**Skýrsla veggur fyrir vegg** (Agnar 26.12.2026: „ýtarlega skýrslu um hvernig hver veggur … er byggt núna, og hvað þarf að gera"):
1. Skiptu mörkum hólfsins í vegghluta þar sem eitthvað breytist: ás, hæð, flokkur, aldur eða hvað er hinum megin. Númeraðu þá á korti.
2. **Lestu ÖLL sett hússins, ekki bara það nýjasta**, og skráðu fyrir hvern vegg hvaða ár hann sést fyrst og hvaða merkingu hann ber þá. Merking sem
   birtist fyrst á nýlegu blaði þar sem áður stóð skilrúm er grunsamleg: hún segir hvað átti að vera, ekki hvað var byggt.
3. Á hvern vegg fara fjórar línur: núna, hinum megin, hvað þarf, hvað á að skoða. Segðu hvað er málsett, hvað er mælt á teikningu og hvað er óséð.
4. Raðaðu eftir óvissu og nefndu hvaða vegg á að opna **fyrst**. Reiknaðu bæði líklega tölu og versta tilfelli.
5. Verð og mál fara í læsta kerfið hjá Johnny og skjalið til Agnars, aldrei í repóið.

### 7. Stærð hólfsins
Meginbrunahólf án úðakerfis: mest 2.000 m² undir 800 MJ/m² og 1.000 m² yfir (9.6.12). Pallar teljast með í samanlögðu flatarmáli.
Fari hólfið yfir, eru leiðirnar þrjár og best er að nefna þær allar:
1. **Skipta hólfinu í tvennt** með vegg eða tjaldi í sama flokki. Oft er skilveggur þegar til. Reiknaðu hvorn hluta fyrir sig.
2. Vatnsúðakerfi (mörkin fimmfaldast).
3. Full brunahönnun og áhættugreining, sem getur leyft meira.

Sér regla krefst úðakerfis í lager- og iðnaðarhúsnæði yfir 2.000 m² (9.4.6, tafla 9.03). Taflan segir ekki hvort það er húsið allt eða
hólfið, svo segðu að brunahönnuður skeri úr þegar húsið er stærra en það. Lofaðu aldrei „án úðakerfis" upp á eigin spýtur.

### 8. Milliloft
- **2,50 m** undir og ofan á, þar sem unnið er (6.8.2). Hæð ofan á er mæld upp undir **bita**, ekki þak.
- Settu það þar sem þakið er hæst og ekki yfir innkeyrslu.
- Yfir 200 m² í notkunarflokki 1, eða helming gólfsins undir, telst það **sérstök hæð** (9.3.2).
- Súlur undir því eru í „meðal" áhættu: R 60, R 90 eða R 120 eftir brunaálagi (tafla 9.10 og 9.11).
- Skrifaðu „tillaga" í nafnið þegar staðurinn er þín hugmynd.

### 9. Innkeyrsluhurðir
- Lestu **útlitið**: ein hurð á hvert lokað súlubil, mitt á milli súlna. Endabil hafa oft vindstífingu; láttu þau vera ef hin duga.
- 4,0 × 3,5 m hentar fólksbílum og jeppum. Sendibíll með háu þaki og breyttur jeppi þurfa að vera mældir sér.
- Gáðu að fjórum hindrunum: hæð undir bita við vegg, **pöllum yfir hurðinni**, steyptum sökkli neðst í veggnum (hann þarf að saga) og
  plássi úti fyrir framan (bílastæði við lóðarmörk minnka það).
- Ný hurð breytir útliti hússins, svo hún er hluti af umsókn um byggingarleyfi. Burðarvirkishönnuður sker úr um stífingu.

### 10. Bílar inni
Settu einn bíl við hverja hurð í réttri stærð. Hamurinn varar við bíl sem rekst upp undir, stendur út úr rýminu, kemst ekki um neina
hurð eða er nær næsta bíl en 1 m. Stærðirnar eru dæmigerðar og metrinn er vinnuviðmið, ekki reglugerð.

### 10b. Stilltu upp 2–3 lausnum þegar pláss er þröngt
Agnar 25.12.2026: „endurmeta hvort við náum 5 hurðum eða lækkum í 4 … hvar lagerinn er best geymdur" · „koma með 2–3 mögulegar lausnir".

- **Ein lýsing, þrjú afbrigði.** Húsið og rekkarnir eru skrifuð einu sinni, afbrigðin breyta aðeins því sem ólíkt er. Grunnmynd,
  þrívíddarmynd og tölur koma úr sömu listum, svo taflan og myndin segja alltaf það sama.
- **Berðu saman það sem skiptir eigandann máli:** bílar inni, nýjar hurðir, afgreiðsla, kaffistofa, lager á gólfi, milliloft, fjöldi
  dekkja. Sama myndavél á allar lausnirnar.
- **Notaðu lága rýmið fyrst undir lager.** Undir pöllum og 2. hæð er of lágt fyrir bíla, svo lagerinn kostar ekkert stæði þar.
- **Afgreiðsla að götunni, ekki innst.** Fylli hún þröngt bil lokar hún lagernum á bak við. Skildu eftir gang í brettabreidd.
- **Skerðu niður nýja hurð, ekki hurð sem er til.** Sú sem er ódýrust að sleppa er sú sem þarf að saga fyrir.
- **Lyftur nær hurðinni** (miðja 3,7 m frá hurðarvegg í stað 5,1) gefa rekkavegg á móti. Opin flekahurð liggur þá yfir bílnum:
  dekkjaskipti (um 1 m lyft) sleppa, full lyftihæð með jeppa þarf lokaða hurð eða háar brautir. Hjólastilling þarf alla dýptina.
- **Teldu dekkin í líkaninu, ekki eftir minni:** 6 dekk á hverja 1,84 m hillu, 12 í rekka. Brennslugildi dekkja er 24–35 MJ/kg eftir
  heimild (Michelin, CFA); þyngdin, um 9 kg á fólksbíladekk, er áætluð og jeppadekk eru þyngri. Reiknaðu MJ/m² bæði fyrir hólfið allt
  og fyrir þéttasta lagerinn einan, og berðu saman við 800 (stærð hólfs) og 1.600 (EI 90 hættir að duga).
- **Reiknaðu hæð undir opinni hurð fyrir hverja hurð.** Flekinn liggur um 15 cm ofan við hurðarhæðina: undir 3,0 m hurð kemst 1,95 m hár
  jeppi um 1,1 m upp, undir 3,5 m hurð um 1,6 m. Sé frí hæð fyrir ofan leysa háar brautir það.
- **Settu slökkvitæki og slöngukefli á grunnmyndina** (`references/bunadur.md`). Í L-laga rými þarf kefli í hvorn arm.
- **Veggur sem er ekki EI-merktur og er inni í einu skráðu rými telst ekki vera þar.** Reiknaðu hann sem nýjan þar til hann sést á staðnum.

### 10c. Berist uppkast frá öðrum: mældu það áður en þú teiknar
- **Skáhorft yfirlit úr teikniforriti er samsíða vörpun.** Finndu tvo vigra á myndinni, eitt súlubil eftir framhliðinni og dýpt hússins
  inn, og leystu hvern punkt í (súlubil, dýpt). Þá færðu breidd hurða, stað lyfta og stærð herbergja í metrum. Beri breidd rýmis saman
  við súlubilið er kvarðinn réttur.
- **Haltu hugmyndinni, lagaðu það sem gengur ekki upp** og segðu hverju var breytt og hvers vegna. Gáðu fyrst að þessu:
  lokar nýtt herbergi leiðinni að rýminu á bak við? Stendur sófi fyrir dyrum? Hverfa gönguhurðir þegar innkeyrsluhurð breikkar?
- **Breið hurð (6 m) í 6,9 m súlubili rúmar tvo bíla hlið við hlið** með um 1,3 m á milli og 0,3 m að karmi. Notaðu skæralyftur þar;
  tvær tveggja pósta lyftur fylla bilið pósta á milli. Athugaðu að akrein hvers bíls liggi innan opsins. Færri en breiðari hurðir losa
  bil fyrir lager, en öll opin eru ný og burðarvirkishönnuður þarf að meta stífingu.

### 11. Settu borðið upp
Skrifaðu húsið sem verklýsingu í metrum (snið: `scripts/hus-og-breytingar/daemi.cjs`) og keyrðu:

```bash
cd .claude/skills/arnold/scripts/hus-og-breytingar
node setja-bord.cjs <mappa lotunnar>/husid.cjs                                    # þurrkeyrsla, skoðaðu bord.png
node setja-bord.cjs <mappa lotunnar>/husid.cjs https://kjarni.vercel.app skrifa   # vistar NÝTT borð og skilar hlekknum
```

- Verklýsing og teikning raunverulegs húss eru í möppu lotunnar, **aldrei í repói**.
- Skriftan býr alltaf til nýtt borð og hleypir engum öðrum skrifum í gegn. Berðu samt `id` og `updated_at` allra borða í
  `turbopaint_boards` saman fyrir og eftir: ein ný röð, engin önnur breytt.
- Skrifaðu ekki í `teikning_bord` og taktu fyrirtæki ekki í þjónustu af þessu tilefni.

- **Tveir bílar við sömu breiðu hurðina:** `s.bill("jeppi", x, d)` setur bíl á ákveðinn stað. Listinn `bilar` setur aðeins einn bíl á hurð.
- **Herbergi til skýringar:** `...s.rymi("Afgreiðsla\n45 m²", [x0, d0, x1, d1], "#9a3412")` teiknar litaðan kassa með nafni, utan reikningsins.
- Pallur sem er fyrir þarf `"til"` aftast í `s.milliloft`, annars telst hann nýr. Hurð sem víkur alveg fyrir nýrri fer í nafn nýju
  hurðarinnar; tvær hurðir á sama stað láta málin skarast á borðinu.

### 11b. Málblað fyrir burðarvirkishönnuð
Gerðu eitt A3-blað með útliti í réttum hlutföllum þegar ný op eru komin á hreint: ný op græn, op sem víkja rauð og strikuð, mál á opum,
á veggbútunum sem standa eftir og á súlubilum. Undir því þrír dálkar: hverju er breytt, hverju hönnuðurinn þarf að svara, hvað er vitað.
Lestu **byggingarlýsinguna** áður en þú skrifar „óvitað“: þar stendur gerð burðarvirkis, hve hátt er steypt og brunamótstaðan (R).

### 12. Sannreyndu og skilaðu
1. Opnaðu hlekkinn í hreinum vafra, í tölvu og síma, með öll skrif stöðvuð. Berðu tölurnar í spjaldinu saman við þínar.
2. Skoðaðu 3D „Í dag" og „Eftir breytingu". Merki eiga ekki að leggjast hvert ofan á annað.
3. Sendu hlekk sem opnar 3D beint: `…/kjarni/turbopaint?bord=<id>&ham=husgerd&syn=3d`, og mynd úr „Vista mynd".
4. Skráðu tölur hússins hjá Charlize á fyrirtækið (kúnnaminni). Regla sem gildir víðar fer í `references/reglusafn.md`.

## Það sem á alltaf að koma fram í svarinu

- Matið er leiðbeinandi. Brunahönnuður, burðarvirkishönnuður og byggingarfulltrúi sveitarfélagsins staðfesta.
- Hvað er mælt á teikningu, hvað er tillaga og hvað þarf að mæla á staðnum (hæð undir bita, súlubil).
- Ákvarðanir sem eigandi hússins tekur: hvort skipta eigi hólfinu, hvort pallur víki, hve mörg dekk eru geymd inni.

## Gildrur sem kostuðu tíma

- **Skráð salarhæð var notuð sem lofthæð.** Munurinn var um metri undir bitum.
- **Rýmið var fyrst of lítið og svo of stórt.** Heill hluti var tekinn með þegar aðeins eitt súlubil hans fylgdi. Öll röðunin og
  allar myndirnar þurfti að gera aftur. Heiti á borð við „hluti B" er ekki afmörkun; útlína með m² tölu er það.
- **Veggur á ási sást ekki í minnkaðri mynd.** Klipptu ásinn út úr blaðinu í fullri upplausn og berðu breidd og dökkva línunnar saman
  við ás þar sem veggur er örugglega og annan þar sem enginn er. Sé hann ekki merktur EI: segðu að hann þurfi að staðfesta á staðnum.
- **Lágur pallur yfir hurð.** Jeppi kemst inn um hurðina en ekki undir pallinn.
- **Greinanúmer eftir minni.** Tafla 9.10 flokkar áhættu, tafla 9.11 gefur R-kröfuna. Lestu frumtextann áður en þú vitnar í hann.
- **Þrír vafrar í einu** gáfu falskar villur. Keyrðu eina skjástærð í einu.

## Næsta skref: raunsæ mynd

Vilji Agnar sýna hvernig húsið gæti litið út fullbúið: `mynd-i-turbopaint.md`. „Raða upp verkstæði“ innréttar sama borð og `&syn=mynd` opnar
myndina beint í símanum. Þurfi meiri gæði eða sérsmíði tekur `raunsaeismynd.md` við með sömu rúmfræði.

## Næsta skref: hvað kostar þetta og hvað þarf að kaupa?

Það er verk **Johnny** 🪓 (`kjarni/.claude/agents/johnny.md`, skill `apex-constructions`), ekki þitt. Kerfið er
`/kjarni/apex-constructions` í Kjarna og les magnið beint af borðinu þínu: hnappurinn „Kostnaður og efnislisti“ er í hamnum.
Til að talan verði rétt þarf borðið þetta:
- **Kvarði** staðfestur á blaðinu og hver veggur merktur **nýr** eða **eldri**, með flokki í dag og eftir breytingu. Nýr veggur er
  reiknaður frá grunni, eldri veggur aðeins með aukaplötu á báðar hliðar.
- **Hæðir** settar (við vegg og í mæni). Þær ráða m² veggjanna.
- **Afgreiðsla, kaffistofa og milliloft** teiknuð sem fletir. Veggir, loft, gólf og gler þeirra eru reiknuð út frá þeim.
- **Ný op** merkt ný, og hurðir með breidd og hæð.
Breytist borðið: „Uppfæra úr teikningu“ sýnir muninn fyrst og snertir aldrei tölu sem Agnar sló inn. Þitt er áfram að segja hvaða
uppbygging stenst; „óstaðfest“ í áætluninni hverfur þegar brunahönnuður eða vottun segir til.
