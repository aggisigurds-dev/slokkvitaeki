---
name: vinnublad-i-reikning
description: Verkferlið „lesa inn vinnublöðin og fullklára reikninginn" frá skanni til tilbúinnar kröfu — Sara les blöðin, útklippa fer á spjald félagsins á Þjónustuverkstæði (Vinnublöð-síutakkinn), úttekt/drög verða til og sala-reikningar klárar reikninginn, skýrsluna og lokaathugunina. Sendir aldrei. Notaðu þegar Agnar sendir skönnuð vinnublöð (myndir eða PDF), segir „lestu inn vinnublöðin", „settu vinnublöðin inn á þjónustuverkstæðið", „klára reikningana eftir blöðunum", „vinnublað → reikningur", eða spyr hvaða blöð eru komin inn. Kveikjuorð: vinnublöð, lesa inn vinnublöð, skönnuð vinnublöð, vinnublað, útklippa, Vinnublöð-sía, fullklára reikning, blað í reikning.
---

# Vinnublað → útklippa → reikningur (tilbúinn, ósendur)

Agnar 16.12.2026: „Væri kannski fínt að gera Skill fyrir verkferlið að lesa inn vinnublöðin og fullklára reikninginn."
Þetta skill er **stjórnandinn**: það raðar saman það sem `sara` (lestur og útklippur) og `sala-reikningar`
(reikningur, skýrsla, lokaathugun) kunna hvort um sig. Ekki afrita reglur þeirra hingað — kallaðu á þau.

**Ekkert fer út úr húsi.** Enginn póstur, SMS, krafa, Payday-sending eða kredit. Niðurstaðan er ÓSENDUR reikningur
í Kröfu yfirliti sem Agnar sendir sjálfur. Kláraðu því söluna ekki í söluborði né við afhendingu: sala þaðan skráist á „Kassi" en ekki
sem úttektarreikningur (krafan sendist ekki lengur sjálf þaðan, síðan 30.12.2026). Blaðið er heimildin (`sara`: „alltaf að fara eftir vinnublaði").

## 0. Áður en nokkuð er klippt — hvaða blöð eru EKKI með

Agnar nefnir stundum blöð sem eru búin („búinn með Bríetartún, Týsgötu, Skólavörðustíg, Nesskip"). Þau eru sleppt:
hvorki klippt né lesin aftur. Sé óljóst hvort blað sé búið, athugaðu `solur` (ósend sala á félagið, `source` `uttekt`
eða `vinnublad`) og `vinnublad_utklippur` — ekki spyrja hann um það sem gögnin segja.
Síða með tveimur blokkum getur átt eina búna og eina óbúna: klipptu blokk fyrir blokk.

## 1. Lestur (Sara) — tveir óháðir lesendur

1. Opnaðu hverja síðu með Read og lestu **blokk fyrir blokk** (hver síða hefur tvær: efri og neðri; haus
   „Fyrirtæki · Athugasemdir · Duft h y · Léttvatn h y · Kolsýra h y").
2. Lestrarreglur Agnars (úr `sara`): engin stærð = duft 6 kg / léttvatn 6 L · Reyksk = alltaf yfirferð ·
   X í y = yfirferð · HRINGAÐ X í h = hleðsla (verkstæði, akstur 2). Lestu dálkinn af því **hvar X-ið stendur**,
   ekki af orðinu við hliðina („2 kg / 5 kg" í kolsýrudálki er kolsýra, ekki duft).
3. **Kallaðu á `sara-coworker` (Agent) til að lesa óháð þér** þegar blokkirnar eru fleiri en fáar: gefðu henni
   myndaslóðirnar, listann yfir blokkir og lestrarreglurnar, og segðu skýrt að hún skrifi EKKERT í gagnagrunn.
   Berðu lestrana saman; það sem skilur á milli fer í `magn` sem „x eða y" — aldrei giska (16.12.2026: hún taldi 5 X
   þar sem ég sá 4–5, og benti á að „Ónýtt" skrifað við hringað X er ónýtt tæki, ekki hleðsla).
4. Hakað hjá „Þjónusta hjá öðrum aðila" er EKKI okkar verk — nefndu það, rukkaðu það ekki. **Undantekning: Merkingar.**
5. **Merking(ar) á blaði** (gátreitur eða „2x V-Merkingar Slökkvitæki") = við setjum upp V-skilti (Agnar 16.12.2026): bættu á reikninginn
   V-merkingunni × fjölda **og einni línu „Uppsetning" × 1** á verðskrárverði (`vorur`), og skrifaðu „2× V-merkingar slökkvitæki + 1× uppsetning" í
   `magn`. Skýrslutextinn „Slökkvitækja V skilti fest upp fyrir ofan slökkvitæki." kemur sjálfkrafa (patch 294) þegar V-merkingin er á reikningnum.
6. **Ónýtt → nýtt í staðinn** (t.d. 3× „Ónýtt" + „3x Ný léttvatn"): ónýtu tækin eru ekki rukkuð, nýju eru rukkuð sem ný; textinn
   „3 léttvatnstæki reyndust ónýt en 3 ný léttvatnstæki sett í staðinn." kemur sjálfkrafa þegar jafn mörg af sömu tegund.
7. Annað handskrifað í „Annað"/spássíu sem passar ekki við tækjadálkana er minnisatriði — Agnar ræður; skráðu það í `magn` sem óafgreitt.

**Magnlínan** er stutt og í tækjaröð: „2× léttvatn 6 L hleðsla · 3× léttvatn 6 L yfirferð · 1× CO₂ 2 kg yfirferð ·
1× brunaslanga yfirferð". Óvissa og það sem vantar aftast í sömu línu.

## 2. Finna félagið — staðurinn er einingin

`fyrirtaeki` (staður: kt + stadur_nr) — **aldrei** bara kennitalan (19 kt ná yfir 78 staði). Fletti upp á kt og heimilisfangi
á blaðinu, lestu `docs/STADREYNDIR.md` og Charlize áður en þú ákveður (`fyrirtaeki`-skillið / `kunnaskra`).
Kennitala sem stenst ekki vartölupróf, nafn sem passar ekki við kt og heimilisfang sem stangast á við kerfið er
spurning til Agnars, ekki val. **Anon-lykillinn les ekki `fyrirtaeki`** (RLS) — uppflettingin þarf SQL-tólið eða
starfsmannakökuna (uid 10, kaflinn „Innskráning lotunnar" í CLAUDE.md; aldrei skrifa kökuna í skrá).

## 3. Útklippa á spjaldið (sést í Vinnublöð-síunni)

Hver blokk verður ein röð í `vinnublad_utklippur` (`fyrirtaeki_id, ar, titill, url, bucket_path, blad, magn, stada`):

1. **Klippa** blokkina úr síðunni (haus + línurnar + „Annað"/gátreitina ef eitthvað er skrifað þar) og bæta við
   40 px borða neðst, litur `(24,27,34)`, hvítur feitletraður texti (Liberation Sans Bold 19 px):
   `Vinnublað <dags.> · <félag, heimilisfang>` — dagsetning aðeins ef hún stendur á blaðinu; **aldrei skanndagsetning
   sem þú veist ekki**. Breidd um 1400 px, JPEG gæði ~88 (Pillow dugar).
2. **Hlaða upp** í fötuna `verkbord-files`, slóð `vinnublod/<fyrirtaeki_id>/<ms>-<slug>.jpg`
   (`POST /storage/v1/object/verkbord-files/<slóð>` með sama aðgangi og appið notar, `js/config.js`; lykill fer aldrei í
   skrá né svar) (leiðrétt 24.12.2026: lýsing á aðgangsreglum fötunnar tekin út; þær á `oryggi`).
3. **Setja röðina inn** með `stada = 'bidur_samthykkis'` — lesturinn er ekki samþykktur fyrr en Agnar segir. `blad` =
   auðkenni blaðs; `magn` = magnlínan; `titill` = skýring undir myndinni.
4. Sláðu ekki inn röð sem er þegar til fyrir sama blað (athugaðu `bucket_path`/`blad` fyrst).
5. Sást mistök: eyðing á röð krefst þess að notandinn svari staðfestingarglugga SQL-tólsins; sé enginn við stoppar tólið
   og má ekki kalla aftur í sömu umferð — segðu honum það og bíddu.

**Sjá niðurstöðuna:** Þjónustuverkstæði → takkinn **„Vinnublöð N"** efst (næst Listi/Breitt/Spjöld). N er fjöldi félaga með OPIÐ
vinnublað. Hann sýnir félög með útklippu, nýjasta efst og opna, óháð því hvort félagið er í vinnslu, á dagskrá, búið eða utan
borðsins, með merki um stöðu og „sett inn dd.mm.áááá". Annars sést útklippan aðeins á spjöldum í vinnslu (Spjöld/Breitt). Valið er
samstillt milli véla (Vidmot `verkstaedi.vinnublad`). Patch 190.

**Búin vinnublöð eru falin (Agnar 16.12.2026: „done, og eru hidden, en hægt að kalla þau fram").** Útklippa með `stada = 'samthykkt'`
sést hvorki á spjöldum né í yfirlitinu. Í yfirlitinu er hnappurinn **„Sýna búin (M)"** sem kallar þau fram (merkt „Búið"; „Fela búin"
fer til baka; Vidmot `verkstaedi.vinnublad_bin`). Ekkert er fjarlægt úr töflunni.

## 4. Fullklára reikninginn (sala-reikningar)

Kallaðu á `sala-reikningar` (eða `rukkari` fyrir heildina) með blaðalestrinum. Hann á verkferlið (greiðandi fyrst, kreditfæra og
endurgera, kt-flutningur, bæta tækjum við, **lokaathugun síðast**). Það sem þetta skill bætir við:

- **Samþykkt = grænt ljós.** Meðan `stada = 'bidur_samthykkis'` / `sara_yfirferd.stada = 'bidur'` er ekkert snert í kerfinu; tillagan
  stendur og Agnar hakar (reglan í `sara`: „Sara-borðið").
- **Afsláttur félagsins ÁÐUR en verð fer í línu (24.12.2026).** Blaðið nefnir hann aldrei. Flettu kjörunum upp fyrir staðinn, í þessari röð:
  ```sql
  select f.id, f.nafn, f.afslattur_pct, t.* from fyrirtaeki f left join discount_tiers t on t.id = f.discount_tier_id and t.virkt where f.id = <id>;
  ```
  Hópurinn (`discount_tier_id`) gengur framar almenna afslættinum; auður flokkur í hópi = almenni afslátturinn gildir þar; fast verð (`…_verd`) gengur
  framar prósentu; akstur og skýrslugerð bera almenna afsláttinn líka. **`afslattur_pct = 0` þýðir EKKI „enginn afsláttur":** mælt 24.12.2026 eru 65 staðir í
  hópi og allir 65 með 0 í þeim reit. Afslátturinn fer á EINN veg (bakaður í línuverð með „· −X% afsl." eða heildarafsláttur, aldrei bæði).
  Reiknaðu samtöluna með og án kjaranna og berðu þá réttu saman við `samtals` áður en salan er vistuð; skrifaðu kjörin í `krafa_note`.
  Félag án skráðra kjara: ekkert giskað, fullt verð. Eigi félagið fleiri staði, lestu fyrst reikninga systurstaðanna: handsleginn
  línuafsláttur þar er hvergi skráður og vörðurinn 554 sér hann ekki. Finnist hann, spurðu Agnar áður en salan er vistuð (28.12.2026). Reglurnar í heild: `sala-reikningar` kafli K.
- Drög úr samþykktri línu: eitt INSERT í `solur` (`sara` → „Drög úr samþykktri SARA-línu"): `source='vinnublad'`,
  `status='final'`, `greitt_med='reikningur'`, `krafa_sent_at` null. **0 kr í línu = óverðlagt, ekki ókeypis.** Innri texti
  í `krafa_note`, **aldrei** í `athugasemdir` (prentast á reikninginn).
- Tæki sem blaðið nefnir en kerfið þekkir ekki: bættu við í gegnum viðmótið/`DB.sb` eins og appið gerir (raðnúmer sjálfgerð) og
  leitaðu fyrst að FC-/TMP-röðum sem eru þegar til á staðnum.
- **Skýrslan og PDF-ið** verða til í appinu sjálfu (`UttektInvoicePdf.saveForSale`, `SkyrslaSolu.endurnyja`), ekki með SQL;
  viðbótarúttektar-spurningunni („Nei, bara leiðrétta skrána") er svarað í viðmótinu. Skýrsla án nafns skoðunaraðila er ógild.
- **Lokaathugun er skilyrði fyrir „tilbúið":**
  `HUB_USER=<kaka lotunnar> node --require ./tools/_sb-preload.cjs tools/reikningur-lokaathugun.cjs R-xxxxxx` — útgangur 0 =
  stemmir. Segðu Agnari hvað var keyrt og hvað kom út; sé eitthvað óprófað, segðu það.
- **Heimsókn með eldri mánuði (vinnublað frá maí, klárað í desember):** stilltu `#_ctc-manudur` og `#_ctc-dags` á mánuð blaðsins. „Klára heimsókn" sýnir
  þá upplýsingaviðvörun „Tækin fá dags. 01/05/2026, ekki daginn í dag … Næsta skoðun 01/05/2027" með „Klára samt". Hún er í lagi: tæki sem hafa þegar
  nýrri skoðunardag eru ekki færð aftur (165, `nyrri`). Fleiri atriði í glugganum → stoppaðu og lestu þau. Hleðslan má ekki bæta við aukalínu úr fyrra
  ástandi (t.d. „📦 Léttvatn 6 kg AB" sem var ekki á blaðinu): fjarlægðu hana með × áður en þú klárar og berðu samtöluna saman við blaðið.
- **Stöku R-númer sem „er ósent og rangt"** (R-000209 hjá RB Rúm, 4.328 kr): lestu `linur` og kreditnótur áður en þú kallar það rangt — það var eldvarnateppi sem
  þegar var kreditfært (R-001037), ekki úttektin. Úttektin er á blaðinu (`sara_yfirferd`, `vinnublad_utklippur`), ekki í þeirri sölu.
- **Skýrslugerð á línu sem Sara-borðið segir 5.600:** Agnar valdi 4.600 (staðalverð) á RB Rúm 16.12.2026. Þegar Sara-lína ber annað verð en staðalverð, spurðu hvort það gildi áður en reikningurinn er kláraður — ekki nota línuverðið sjálfkrafa.
- **Kennitala á samningi passar ekki við staðinn:** flettu báðum upp í opinberri fyrirtækjaskrá (Keldan `keldan.is/Fyrirtaeki/Yfirlit/<kt>`, ja.is) og leitaðu í `email_digest` (7 hólf) á nafn, kennitölu og heimilisfang ÁÐUR en þú ber spurninguna undir Agnar. Mælt 16.12.2026 hjá RB Rúm: önnur kennitalan á þjónustusamningnum reyndist vera annað félag (bílaþvottastöð á sama heimilisfangi og með sömu stjórn), engir tölvupóstar fundust. Kennitölu á samningi er EKKI breytt án Agnars; settu niðurstöðuna í `krafa_note` og kúnnaminni (`minni.cjs --skra … --scope kunni --kt`, aldrei í git).
- **Reikningur fyrir fleiri tæki en eru í tækjaskrá** (Stakkholt: 6 hleðslur, 5 tæki; Agnar: „hafðu 6 tæki í skýrslu"): bættu tækinu við sem afriti af systurtæki með nýju `TMP-`raðnúmeri og sömu dagsetningu, gerðu svo skýrsluna (T=S=I). Aldrei skýrsla sem stangast á við reikning.
- **Greiðandi-kt óútkljáð í kúnnaminni** (charlize): settu það í `krafa_note` og töflu Agnars; reikningurinn er áfram ósendur.
  (leiðrétt 24.12.2026: seinni hluti línunnar hafði dottið út)
- Staðfestu í Kröfu yfirliti að röðin sé þar **ósend** með Senda/Reikningur/Skýrsla-tökkum.
- **Lokaðu blaðinu:** þegar lokaathugun stemmir (eða blaðið reyndist þegar rukkað) skaltu merkja útklippuna BÚNA:
  `update vinnublad_utklippur set stada = 'samthykkt', magn = magn || ' → reikningur R-xxxxxx' where id = …` (þegar rukkað:
  `' — ÞEGAR RUKKAÐ: R-xxxxxx (sent dd.mm.), engin ný úttekt gerð'`). Þá fellur hún af Þjónustuverkstæðinu en er enn til og
  kölluð fram með „Sýna búin". Útklippa sem bíður ákvörðunar helst `bidur_samthykkis` (sést áfram).

## 4b. Leiðrétting eftir að reikningurinn er tilbúinn (ósendur)

Agnar svarar oft eftir á („staðurinn er í raun annað heimilisfang", „sleppa ónýta tækinu"). Allt þetta er afturkræft MEÐAN salan er ósend og þarf
samt NÝJA skýrslu og NÝTT PDF svo skjölin segi það sama og salan. Aldrei fyrir senda/greidda sölu — þar er kredit og endurgerð.

- **Heimilisfang staðar leiðrétt** (Agnar segir hvað er rétt): `fyrirtaeki.heimilisfang`, `customers_base.heimilisfang` og
  `uttaeki.location` (dagsetningarfall: „Dalbrekku 15, …") í einu; skráðu gamla gildið í `fyrirtaeki.athugasemdir`. Svo
  `SkyrslaSolu.endurnyja(coId)` fyrir skýrsluna (sú gamla verður „leyst af hólmi"). **Reiknings-PDF-ið ER með heimilisfangið**
  (233 `kaupandi`) en úreltisprófið (517 `urelt`) ber aðeins saman R-númer, kt og upphæð — `saveForSale` svarar `null` („þegar til") og
  gamla PDF-ið með gamla heimilisfanginu stendur. Lausn: merktu gamla afritið fyrst „leyst af hólmi"
  (`CompanyAttachments.supersede(coId, [id], 'Reikningur R-… (nýtt afrit)')`) og kallaðu svo á `saveForSale`. Lestu bæði PDF-in
  með `pdftotext` og staðfestu heimilisfangið áður en þú segir „búið".
- **Ónýt tæki ekki rukkuð** (Agnar segir „sleppa"): taktu ónýtu línuna úr `solur.linur`, reiknaðu upphæð án vsk, vsk (24 %, núllstillt
  á heila krónu) og samtals upp á nýtt, settu tækin á `uttaeki.status = 'onytt'` (þá telur skýrslan þau ekki og T=S=I helst), gerðu
  nýja skýrslu með `SkyrslaSolu.endurnyja` og nýtt PDF með `saveForSale` (upphæðin breyttist, svo úreltisprófið grípur það sjálft).
  Textinn „N léttvatnstæki reyndust ónýt en N ný sett í staðinn" helst réttur. Innri skýring í `krafa_note`.
- Skrifaðu hvað var breytt og hvaða tölur komu út í `krafa_note` (aldrei í `athugasemdir`), keyrðu lokaathugun á ný og segðu Agnari
  gömlu og nýju upphæðina.

## 4c. „Í vinnslu" á Þjónustuverkstæðinu — LISTA, EKKI AFMERKJA (Agnar 16.12.2026)

**Regla: taktu ekkert félag úr „í vinnslu" fyrr en Agnar hefur factcheckað.** Lota afmerkti 9 félög sem höfðu aðeins flaggið „úttekt hafin"
og Agnar lét setja þau öll aftur strax: „hafðu þau öll í vinnslu þar til við erum búin að factchecka" — og flaggið segir stundum til um
vinnu sem er ekki skráð í tækjaskrá (Bolasmiðjan var í vinnslu þann dag). Skortur á skoðun í gögnum er ekki sönnun fyrir því að ekkert sé í gangi.

Það sem þú mátt gera: **lista og flokka**, ekki breyta stöðunni.

Eina reglan um „í vinnslu" er `IVinnslu` (patch 476): flagg („úttekt hafin") EÐA óklárað drög EÐA tæki á verkstæði. Listaðu með
`ThjonustuVerkstaedi.buckets().vinnsla` og `IVinnslu.astaedur(id)` (lesaðgerð; hlerað skrif í route), berðu saman við `uttaeki.last_insp`
(2026), `solur`/`customer_documents` á kt og stað, og flokkaðu í töflu til Agnars:

- **Aðeins flagg, engin vinna sjáanleg í gögnum:** tillaga að afmerkingu, en Agnar ákveður. Verði það samþykkt: þröngt skrif eins og `unVinnsla` í 190,
  `AppSettings.save({ arsskodun_customers: { '<id>': { field_inspected_year: 0, sv_force_unstarted: true } } })`, eitt félag í einu, gömlu gildin skráð
  í svarið. Afturköllun: `{ field_inspected_year: 2026, sv_force_unstarted: false }` (staðfest 16.12.2026: talning fer aftur í 23/96/515).
- **Verk eftir:** tæki skoðuð á árinu en engin sala/skýrsla, óklárað drög, tæki á verkstæði, vinnublað sem bíður samþykkis, sala sem er augljóslega
  röng (t.d. 4.328 kr fyrir 18 tæki).
- **Rukkað en skýrsla ársins vantar (Agnar 16.12.2026: „máttu búa til skýrslu miðað við dags reiknings"):** lestu GAMLA reikninginn fyrst
  (`customer_documents.storage_path` → `pdftotext`) svo þú vitir hvað var rukkað (Lautargata 5 var sala á 4 NÝJUM tækjum, ekki yfirferð; Pad Thai 1
  yfirferð). Gerðu svo skýrsluna **án** „Klára heimsókn" (það býr til nýjan reikning): opnaðu félagið, settu `#_ctc-manudur` og `#_ctc-dags` á mánuð og
  dag REIKNINGSINS, veldu stöðu tækja eins og reikningurinn (yfirferð eða nýtt), „Staðfesta lista" (textinn kemur) og ýttu aðeins á „📄 Búa til
  úttektarskýrslu". Leiðrétt 28.12.2026 (hér stóð að tækjadagsetningar breyttust ekki): takkinn kallar `advanceInspectionDates` í 129 og GETUR fært `last_insp`/`next_insp`/`status` á `uttaeki`; athugaðu tækin á eftir. `solur` breytast ekki (270 setur aðeins inn raðir ef skýrslutalan er hærri en tækin).
  Stemmi fjöldi tækja í skrá ekki við reikninginn (Stakkholt: 6 hleðslur á reikningi, 5 tæki) — **gerðu ekki skýrslu sem stangast á**, spurðu Agnar.
  **Skoðunaraðili: SJÁLFGEFIÐ HÁKON ALLTAF (Agnar 19.12.2026: „láttu default Hákon alltaf vera skoðunarmann, Agnar sem fyrir hönd þegar claude gerir") — þetta gengur framar eldri reglunni frá 16.12 („hafðu bara Elías á eldri").** Elías (eða annar) aðeins ef Agnar nefnir hann í því verki eða starfsmaðurinn skráði heimsóknina; þá `#_ctc-skodun` á hans nafn og sama nafn í `solur.starfsmadur`. Gerðu skýrsluna (eða endurnýjaðu hana með `SkyrslaSolu.endurnyja`). Reitur er texti, ekki val.
  **Fastir reitir þegar Agnar biður um „skýrslu og reikning" (19.12.2026, `sala-reikningar` kafli M):** Annað (úttektartexti), Skoðunaraðili (Hákon), Fyrir hönd (Agnar Sigurðsson), og „vegna"-línan á reikningnum: `solur.athugasemdir` = `ársskoðunar á slökkvitækjum í <mánuður> <ár>` með mánuði og ári SKÝRSLUNNAR (litlir stafir, broddar: maí, júní), ekki dagsetningu reikningsins. Reikningur sem verður til úr vinnublaði fær þessa línu EKKI sjálfkrafa — settu hana. Lokaathugunin (`tools/reikningur-lokaathugun.cjs`) fellur á „Fastir reitir" ef eitthvað vantar.
- **Búið í ár (`last_year_inspected = 2026`) setur þú aðeins** þegar skoðun ársins er sönnuð (tæki með `last_insp` 2026 OG sala/skjöl) og
  skýrsla ársins er til, og Agnar hefur samþykkt; árslásinn hefur áhrif á Ársskoðun og Fjármála-yfirlit.

## 5. Skil til Agnars

Ein tafla í lokasvari: félag · hvað blaðið segir (`magn`) · hvað er óvíst · staða (útklippa komin / reikningur tilbúinn ósendur /
vantar ákvörðun). **Ákvarðanirnar aftast**, ekki ofarlega í texta (Agnar 16.12.2026). Ekki bera upp spurningu sem svarið við
er augljóst.

## Gildrur sem hafa bitið

- Lota las „vinnublöð" sem öll skönnin í kerfinu; Agnar átti við þau sem hann hafði sent í GÆR. **Spyrðu aldrei um það sem
  tímasetningin segir** — fylgdu skjölunum sem hann límir í spjallið og slepptu því sem hann segir búið.
- Útklippa sem er löngu til hefur ekkert að segja ef hún sést aðeins á spjöldum í vinnslu — sýndu Vinnublöð-síuna.
- Heimilisfang á blaði og í kerfinu ber ekki saman: **ekki giska.** Skráðu það í `krafa_note`, segðu Agnari og leiðréttu í kerfinu
  þegar hann hefur svarað (kaflinn 4b) — Marpól 16.12.2026 reyndist blaðið rétt og kerfið rangt.
- Gamla reiknings-PDF-ið heldur gamla heimilisfanginu þótt staðurinn sé leiðréttur (sjá 4b). Lesið PDF-ið, ekki töluna.
- `fyrirtaeki` er læst fyrir anon: uppflettingin er fyrsta skrefið sem stoppar ef enginn SQL-aðgangur er til staðar.
