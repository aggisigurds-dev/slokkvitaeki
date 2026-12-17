# Úttekt frá vinnublaði til ósends reiknings — verkferli, vandamál, umbætur (16.12.2026)

Punktar úr tveimur dögum af raunverulegum úttektum (vinnublöð frá 8.–11.12.), skrifaðir jafnóðum. Agnar bað um: (1) verkferlið, (2) hvernig á að bregðast við
vandamálum, (3) hvað mætti breyta í kerfinu til að auðvelda úttektir og laga villur sjálfar, (4) hvað er ruglingslegt í viðmótinu.
Ítarlega skref-fyrir-skref lýsingin er í `.claude/skills/sara/SKILL.md` (kaflinn „Úttekt frá blaði til ósends reiknings") og stjórnandinn í
`.claude/skills/vinnublad-i-reikning/SKILL.md`. Hér er yfirlitið — **engin kennitala, netfang eða viðkvæmt kúnnagagn á heima í þessari skrá** (repóið er opinbert).

## 1. Verkferlið í tíu skrefum

1. **Skanninn → blokkir.** Hver síða hefur tvær blokkir (efri/neðri). Lestu hverja fyrir sig; fáðu óháðan lestur (`sara-coworker`) ef blokkirnar eru margar.
2. **Athuga áður en nokkuð er gert** (kafli 2): er blaðið þegar rukkað? passar staðurinn? er samningur?
3. **Útklippa** á spjald félagsins (`vinnublad_utklippur`, sést í „Vinnublöð"-takkanum á Þjónustuverkstæði) með lestrinum í `magn`.
4. **Tæki eftir blaðinu:** vanti tæki → stofna; umfram tæki → eyða (regla Agnars) eða endurnýta sem „Nýtt"; stöður per tæki.
5. **Aukalínur** (V-merki × fjöldi + Uppsetning × 1 þegar blaðið segir Merkingar) og **verð samnings** (akstur, skýrslugerð) í reitunum.
6. **Framkvæmd = Desember**, **Dags.** (blaðsins eða dagurinn í dag), **Skoðunaraðili Hákon**, **undirritun Agnar**.
7. **Tæma texta­reitinn og „Staðfesta lista"** — textinn kemur sjálfkrafa (294).
8. **„Klára heimsókn"** → forskoðun → lesa → „Staðfesta — búa til reikning".
9. **Skýrslan:** býr til sjálf nema tæki séu „ný"/ónýt — þá handvirkur hnappur. Lesa PDF-ið.
10. **Lokaathugun** + Kröfu yfirlit (ósend) + `krafa_note` með heimild fyrir verði. **Ekkert sent.**

## 2. Athuganir ÁÐUR en byrjað er (þær spöruðu tvítekningu í dag)

| Athugun | Hvernig | Dæmi úr dag |
|---|---|---|
| Er blaðið þegar rukkað? | `solur` á sama stað síðustu 14 daga, `source` uttekt/vinnublad, sömu línur | Húsfélag fékk reikning (sendan) fyrir sömu 5 hleðslurnar 11.12. — blað 7 var þegar búið; engin önnur úttekt gerð |
| Stemmir staðurinn? | kt, nafn og **heimilisfang** á blaði gegn `fyrirtaeki` | Eitt félag: heimilisfang á blaði ≠ heimilisfang í kerfinu (kt stemmir) — flaggað |
| Er samningur? | Charlize (`topic` verd/samningur), `discount_tiers`, `company_pricing` | Heimaleiga: yfirferð 2.000 og hleðsla 4.350 koma sjálfkrafa, **akstur 2.400 og skýrslugerð 0 þarf að stilla á hverja heimsókn** |
| Tækjalistinn gegn blaðinu | `uttaeki` á staðnum | Tæki sem ekki voru á blaðinu (1 duft) / vantaði (2 léttvatn) |
| Gamalt ástand í reitum | tripState úr fyrri lestri | Gömul dagsetning, gamall handskrifaður texti og gömul aukalína (þrýstimælir, 1.928 kr, ekki á blaðinu) stóðu eftir — **lestu hverja reikningslínu gegn blaðinu áður en lista er staðfestur** |
| Opnir eldri reikningar | `solur` ósend á staðnum | POS-reikningar frá í sumar standa ósendir á tveimur stöðum — ótengt, nefnt við Agnar |

## 3. Vandamál og viðbrögð

| Einkenni | Orsök | Viðbrögð |
|---|---|---|
| Sjálfvirki textinn kemur ekki / er rangur | Reiturinn er ekki tómur (gamall texti úr fyrri lestri). 294 skrifar aldrei yfir texta | Tæma `#_ctc-notes-ta`, ýta á „Staðfesta lista" (eða „✨ Búa til texta") |
| Textinn nefnir ekki V-skilti / „ónýt → ný" | V-merkið er ekki á reikningnum (heitið er „V-merki slökkvitæki 15x15", ekki „V-merking"); fjöldi ónýtra ≠ nýrra af sömu tegund | Setja V-merkið inn sem aukalínu; ósamstæður fjöldi heldur gamla orðalaginu viljandi |
| Vinstri tækjalistinn sýnir aðrar stöður en reikningurinn til hægri | Stöðu var breytt með kóða (`UnitServicePicker.setChoice`); listinn teiknast aðeins úr vistuðu ástandi | Endurhlaða síðuna og staðfesta með skjámynd áður en listinn er staðfestur |
| Gluggi: „Dagsetningin … er úr fyrri heimsókn" / „Dagsetningu skoðunar vantar" | Dags.-reiturinn geymir dag úr fyrra ástandi, eða er tómur | Skrifa rétta dagsetningu (`dd/mm/áááá`) eða „Laga fyrst"; framkvæmdarmánuður þarf að passa |
| Klára heimsókn bjó til reikning en **enga skýrslu** | Tæki sem eru „ný"/„ónýt"/sleppt teljast ekki yfirfarin → sjálfvirka skýrslan er viljandi sleppt (viðvörun birtist) | Ýta á „📄 Búa til úttektarskýrslu"; staðfesta „SKJÖL 2 af 2" |
| Lokaathugun: „verð ekki úr verðlista" | Samningsverð (Heimaleiga) víkja frá almenna verðlistanum | Rétt og á að standa; skrá heimildina í `solur.krafa_note` (aldrei `athugasemdir` — það prentast) |
| Reikningur með rangt verð eftir á (ósendur) | Samningsverð stillt vitlaust | Breyta línum og heildum í `solur` (ósend: `krafa_sent_at`/`dk_invoice_id`/`paid_at` tóm), svo `UttektInvoicePdf.saveForSale` — nýtt PDF, gamla merkt „leyst af hólmi"; lokaathugun á eftir |
| Forskoðun er tóm í sjálfvirku prófi | Forskoðunin er í iframe; viðvörunargluggi kom á undan | Lesa `page.frames()`, svara viðvörun áður en forskoðun er lesin |
| Skýrslutaflan segir „Í lagi: Já" fyrir tæki sem voru dæmd ónýt | Skýrslan telur eftir `uttaeki.status`; „Ónýtt" í heimsókninni breytir aðeins vali heimsóknarinnar og tækið er rukkað á yfirferðarverði — sjálfvirki textinn segir hvað gerðist en taflan telur ónýtu tækin með | Segja Agnari (ákvörðun: á taflan að sýna ónýt sér?); ekki breyta `status` í gögnunum því þá stemmir tækjafjöldinn (T=S=I) ekki við reikninginn |
| Reiknings-PDF ber gamla heimilisfangið þótt staðurinn sé leiðréttur | `saveForSale` ber aðeins saman R-númer, kt og upphæð við PDF-ið sem er til (517 `urelt`) — heimilisfang er ekki með, svo svarið er „þegar til" (`null`) | Merkja gamla afritið „leyst af hólmi" (`CompanyAttachments.supersede`) og kalla svo á `saveForSale`; lesa bæði PDF-in með `pdftotext` |
| Agnar segir „sleppa ónýta tækinu" eftir að reikningurinn er tilbúinn | Ónýtt tæki er rukkað á yfirferðarverði og talið „Í lagi" í skýrslu af því staða tækisins er óbreytt | Taka línuna úr `solur.linur`, reikna heildir upp á nýtt, setja tækin á `status = 'onytt'`, ný skýrsla (`SkyrslaSolu.endurnyja`) og nýtt PDF; lokaathugun á ný (reynt á Smárinn 16.12.2026: 7 tæki á skýrslu og reikningi) |
| Skriftan prentaði rangt R-númer | Hún las fyrsta „R-…" á síðunni (annar reikningur stóð þar) | Sækja söluna úr `solur` á félaginu og tímanum, ekki úr texta síðunnar |
| Gluggi „Búa til ANNAN reikning samt?" | Tvítekningarvörn (sama félag, sama dag) | **Hætta við** (ekki samþykkja í sjálfvirkni — öryggisrofi `SAFE_CONFIRM`) |
| „Eyða 1 völdum tækjum? Þetta er ekki afturkræft" | Eðlileg staðfesting (hnappurinn er „Já", enginn `role=dialog`) | Sjálfvirkni verður að leita að takkanum „Já" |
| Supabase-tólið stoppar umferðina | `DELETE` í SQL biður notandann um staðfestingu og læsir tólinu ef enginn svarar | Setja eyðingu síðast, eða eyða í viðmóti appsins; sjá minnisnótuna um þetta |
| Félagaleit/uppflettingar brenna við | `fyrirtaeki` er læst fyrir anon-lykilinn | Nota SQL-tólið eða kökuna (uid 10) |

## 4. Hvað mætti breyta í kerfinu (tillögur, í forgangsröð)

**A. Færri handtök (úttekt úr blaði á einni mínútu)**
1. **Skipulagður lestur í stað texta:** `vinnublad_utklippur.magn` er texti. Með JSON-dálki (`taeki: [{tegund, staerd, adgerd, fjoldi}]`, `merkingar`, `kt`, `dags`) gæti takki á spjaldinu „Búa til úttekt úr blaði" sett öll tækjaval, aukalínur og dagsetningu sjálfur. Allt sem Sara gerir með skriftu í dag (tækjaval, aukalínur, akstur, mánuður) verður þá eitt kall (`UttektFlow.run(config)`).
2. **Samningur sem gögn, ekki minni:** `company_pricing` hefur yfirferð/hleðslu en **ekki akstur og skýrslugerð** (Heimaleiga). Með þeim lyklum (eða `samningur`-röð per félag með akstur, skýrslugerð, nýtt-afslátt) kemur allt rétt sjálfkrafa og lokaathugun hættir að vera rauð af ástæðu sem er rétt.
3. **Bæta tækjum við í magni með stöðu:** „+ Bæta við tæki" er með magn 20 og stöðu „Hleðsla" sem sjálfgefið. Vantar „Bæta við N × [tegund] [stærð] sem [staða]" og „setja N af [tegund] á [stöðu]" (í dag eitt tæki í einu eða gátreitir).
4. **Sama fjöldaaðgerð fyrir „ný tæki í staðinn":** merkja ónýt og ný í einni aðgerð og láta textann og reikninginn fylgja (textinn gerir það nú þegar ef fjöldinn stemmir).

**B. Sjálfsleiðrétting og vörn**
5. **Tvítekningarvörn á staðnum, ekki aðeins á deginum:** „Búa til ANNAN reikning samt?" gildir í dag. Bæta við: sami staður, sömu tegundir/fjöldi, síðustu 14 daga → viðvörun með R-númeri (í dag stoppaði aðeins handvirk athugun blað sem var þegar rukkað).
6. **Lokaathugun les samninginn sjálf** (company_pricing + afsláttarhópur) og merkir „samningsverð ✓" í stað ✖ sem krefst nótu. Hún á líka að athuga: þrýstimæli/aukalínur sem eru ekki á blaðinu, dagsetning í öðrum mánuði en framkvæmd, skoðunaraðili tómur.
7. **Úrelt gögn úr tripState hreinsast við nýja heimsókn:** dagsetning, texti og aukalínur frá fyrra ástandi (sem eru ekki merkt af manni) ættu að merkjast „úr fyrri heimsókn" í reitnum sjálfum (í dag aðeins fyrir dagsetningu, í glugga á síðustu stundu).
8. **„Klára heimsókn" búi til skýrsluna líka þegar tæki eru „ný":** ný tæki teljast „yfirfarin" í skýrslunni (hún telur þau nú þegar). Annars er engin sjálfvirkni eftir fyrir algengasta tilvikið (ný tæki).
9. **Textinn endurnýjast sjálfur** þegar hann er enn sá sem 294 skrifaði (`notesAuto`) og tækjalistinn eða aukalínur breyttust — í dag birtist aðeins „úreltur texti" viðvörun.
10. **Eftirlit með misræmi um nótt:** vörður sem ber saman `vinnublad_utklippur` (samþykkt) við sölur á staðnum og segir „blað án reiknings" / „reikningur án blaðs" (til er `audit-vinnublad-an-solu`; vantar hina áttina).

**C. Prófanleiki (svo Sara þurfi ekki að skrifta DOM)**
11. Stöðug auðkenni (`data-testid`) á takka og reiti í úttektarspjaldinu og forskoðuninni; forskoðunin ætti að skila gögnum (`window.UttektForskod = {samtals, linur}`) auk myndar.
12. Lesaðgangur að `fyrirtaeki` fyrir verkfæri með starfsmannatákni sem **RPC** (uppfletting á kt/heimilisfangi → id) í stað þess að kalla á SQL-tólið.
13. **Skýrslutaflan fyrir ónýt tæki:** „Fjöldi / Í lagi" ætti að sýna ónýt tæki sér („Ónýt: 3") í stað þess að telja þau „Í lagi: Já" (kom í ljós á úttekt þar sem 3 af 6 léttvatnstækjum voru dæmd ónýt og 3 ný sett í staðinn). Þarf þá að láta T=S=I-athugunina (lokaathugun) skilja ónýt tæki.
14. Raðnúmer tækja eru ekki einkvæm (mörg tæki bera sama `AE…`-númer) — gerir „finna tækið" og afritun ótrygg. Setja `unique` (eða nota `id` alls staðar).
15. **Úreltisprófið beri líka saman heimilisfang og tækjafjölda:** nú sér hvorki 517 né lokaathugunin að PDF-ið ber heimilisfang sem var leiðrétt eftir á, né að skýrsla og reikningur hættu að stemma við tækjaskrá. Prófið ætti að lesa dagsetningu/heimilisfang úr `customer_documents` og endurnýja sjálft.
16. **Skýrsla fyrir ELDRI úttekt:** leiðin er til án kerfisbreytingar (mánuður og dagur reikningsins, „Staðfesta lista", aðeins „Búa til úttektarskýrslu"), en hún er falin í fimm skrefum. Takki „Gera skýrslu fyrir reikning R-…" sem les gamla reikninginn og setur mánuð, stöðu tækja og texta sjálfur myndi loka félögum sem eru enn „í vinnslu" aðeins vegna þess (rukkað, skýrsla ársins vantar).
17. **„Í vinnslu" geymi ástæðu og dagsetningu:** flaggið „úttekt hafin" hefur engan tímastimpil eða höfund, svo ekki sést hvort það er gleymt eða raunverulega í gangi (23 félög voru í vinnslu 16.12.2026, 9 án sjáanlegrar vinnu í gögnum — en ekki öll gleymd).

## 5. Ruglingslegt í viðmótinu

1. **Sex svipaðir hnappar með ólíkar aukaverkanir:** „Staðfesta lista", „Merkja skoðun", „Vista óklárað", „Vista / í Vinnslu", „Klára heimsókn — búa til reikning", „📄 Búa til úttektarskýrslu". Tveir þeirra stimpla dagsetningar á ÖLL tæki án þess að spyrja („Merkja skoðun", „Búa til úttektarskýrslu"), annar býr til reikning. Þarf eitt „Klára allt" og eitt „Aðeins vista".
2. **Vinstri listi og hægri reikningur geta sýnt sitt hvað** eftir breytingu (listinn endurteiknast ekki úr sama ástandi og reikningurinn).
3. **Tvöföld dagsetning:** „Framkvæmd" (mánuður) og „Dags." (dagur) auk daginn sem „Staðfesting" stimplar á tækin („skoðuð 16/12/2026") — ekkert segir hvaða þeirra fer hvert (reikningur ber Dags., tækin bera daginn í dag, skýrslan mánuðinn).
4. **Gráir „t.d."-textar líta út eins og gildi** (`Maí`, `16/12/2026`) — ekki sést hvort reitur er tómur eða forútfylltur.
5. **🚫-hnappurinn á tækjalínu** (merkja ónýtt) hefur engan texta; tooltippið segir að ónýtt tæki **rukkist á yfirferðarverði** (vinnan var unnin) — það kemur á óvart þegar blaðið segir „ónýtt, nýtt í staðinn".
6. **„Listi staðfestur — smelltu til að opna"** opnar listann og **hreinsar öll hökin**; lítið sem varar við því.
7. **„SKJÖL 2 af 2"** telur viðhengi, en reikningur og skýrsla eru geymd á tveimur stöðum (`customer_documents` og viðhengjalisti) og stundum vantar röð í annarri — „2 af 2" getur sagt satt þótt fyrirspurn á skjalatöfluna finni aðeins reikninginn.
8. **„Starfsmaður: Kassi"** stendur á úttektarreikningum í forskoðun (sameiginlegur kassareikningur) — ruglar þegar þetta er úttekt Hákons.
9. **Takkinn „Vinnublöð" og „Vinnublað"-hlutinn á spjaldinu** voru aðeins sýnilegir í „Í vinnslu"; eldri útklippur sáust hvergi (lagað 16.12 — takkinn sýnir öll félög).
10. **Heiti varanna:** „V-merki slökkvitæki 15x15" á reikningi en „V-merkingar" á blaði og í máli Agnars — leit á „merking" finnur ekkert.
11. **Skilaboðin „Eitt atriði stemmir ekki"** nefna aðeins eitt atriði í einu; maður veit ekki hvort fleiri koma þegar það er lagað.

## 6. Hvað var gert í dag (án kúnnagagna)

- Vinnublöðin (7 síður, 13 blokkir) lesin tvisvar óháð, klippt og sett á spjöld; 9 bættust við í töfluna, Klöpp-útklippu eytt.
- 8 úttektir kláraðar með skýrslum og **ósendum** reikningum (Heimaleiga, Bolasmiðjan og sex af blöðunum 8.12.): R-001625 til R-001632; lokaathugun stemmir á öllum átta og skýrslurnar lesnar. 1 blað var þegar rukkað (sjá kafla 2) og var ekki gert aftur; 4 blokkir sagði Agnar búnar (Bríetartún, Týsgata, Skólavörðustígur, Nesskip) og voru ekki snertar.
- Tæki á einu félagi sem var ekki á blaðinu (dufttæki) var eytt að reglu Agnars (kafli 1, skref 4), 2 léttvatnstæki bætt við, 3 við annað; ein röng aukalína fjarlægð.
- Fundin villa í minni eigin V-skilti-reglu (vöruheitið) — lögð inn sama dag (#1127) með prófi á raunverulegu heiti.
- Tveir Heimaleigu-reikningar leiðréttir að samningi (akstur 2.400, skýrslugerð 0) og Bolasmiðju-reikningur fékk −15% á ný tæki og V-merki að beiðni Agnars.
- Marpól: heimilisfang á blaði og í kerfinu bar ekki saman; Agnar staðfesti að blaðið var rétt og heimilisfang var leiðrétt í `fyrirtaeki`, `customers_base` og á 6 tækjum, ný skýrsla og nýtt reiknings-PDF, lokaathugun stemmir.
- Smárinn: ónýtu léttvatnstækin (3) ekki rukkuð að beiðni Agnars og tekin úr tækjaskrá; reikningurinn úr 96.355 í 84.637 kr með vsk, ný skýrsla (7 tæki) og nýtt PDF, lokaathugun stemmir.
- Vinnublöð merkt „búin" (`stada = 'samthykkt'`) eru falin á Þjónustuverkstæðinu en kölluð fram með „Sýna búin" (patch 190).
- „Í vinnslu": 9 félög sem höfðu aðeins flaggið voru afmerkt, en Agnar lét setja þau öll aftur („hafðu þau öll í vinnslu þar til við erum búin að factchecka"); staðan er óbreytt (23 í vinnslu). Regla í skillinu `vinnublad-i-reikning`, kafli 4c: lista og flokka, afmerkja aðeins að ósk Agnars.
- RB Rúm: vinnublaðið frá 7.5.26 (samþykkt, 18 tæki skráð) var klárað með „Klára heimsókn" á mánuði blaðsins: R-001633 (ósendur) og skýrsla maí 2026; stöku R-númerið sem sást var gamall, þegar kreditfærður POS-reikningur. Greiðandi-kt er óútkljáð (kúnnaminni) og skýrslugerð er 5.600 samkvæmt samþykktri línu, svo lokaathugun er rauð á verði og ákvörðun er hjá Agnari.
- Skýrslur fyrir tvær rukkaðar úttektir (apríl 2026, mánuður og dagur gamla reikningsins), án nýrra reikninga og án breytinga á tækjadagsetningum.
