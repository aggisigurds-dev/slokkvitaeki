# Finna aðaluppdrætti og taka vinnuröðina

- Eitt nefnt hús: „Að finna teikningar" (Reykjavík) eða „Teikningar utan Reykjavíkur" hér að neðan.
- „Taktu næstu staði": „Teikningaverkröð eftir póstnúmeri".
- Er blaðið þegar til hjá okkur? Athugaðu geymsluna fyrst, sjá „Hvar blöðin eru geymd" í `teikning-og-turbopaint.md`.
- Hafnarfjörður lokar teikningasafninu á frídögum (Charlize #4868: 24.–27.12. og 31.12.–3.1.). map.is skilar þá 0 teikningum
  fyrir hvert hús; það er lokunin, ekki merki um að húsið eigi enga teikningu.

## Teikningaverkröð eftir póstnúmeri

- **Eitt nefnt hús:** taktu það strax. Fyrir lotu skaltu keyra lesfyrirspurnina
  `tools/arnold-teikningaverkrod.sql` í rót Slökkvitækja. Veldu `sveitarfelag`
  þegar Agnar nefnir bæ, t.d. Selfoss, Hveragerði, Akranes, Keflavík eða Njarðvík. Settu í staðinn `postnumer` í tilgreindri röð þegar hann
  nefnir póstnúmer. Taktu Hafnarfjörð (221, síðan 220) ef röðin er frjáls (Reykjavík á meðan safn Hafnarfjarðar er lokað), allt að átta
  þjónustustöðum í senn. Innan póstnúmers fara staðir án ársskýrslu fremst.
  Skortur á skýrslu er vísbending um að heimsókn sé eftir. Settu fyrirtækisauðkenni
  opinna speglunar- og handvirkra verka í `i_eftirfylgni` áður en þú myndar næstu
  lotu, svo þau haldi ekki uppi röðinni.
- **Hver staður:** staðfestu heimilisfang, sveitarfélagsnúmer, landnúmer og rétta byggingu í staðfangaleit. Póstsvæði raða vinnunni. Athugaðu
  fyrst `teikning_bord.haedir` og Supabase Storage. Ef myndin vísar enn á
  sveitarfélagið skaltu fyrst leita að sama frumriti í fyrirliggjandi spegli.
  Þegar engin mynd er til, leitaðu að nýjustu staðfestu grunnmynd fyrir hverja
  hæð í réttu sveitarfélagi. Skráðu blað og blaðsíðu sérstaklega í fjölsíðuskjali.
- **Hafnarfjörður:** ef aðgangur frá netþjóni bregst, athugaðu
  `teikn_spegill_bidrod` og notaðu núverandi speglunarleið um
  `teikn-pdf`/`teikn-blad` eða `tools/spegla-teikningar.cjs` á skrifstofutölvunni.
  Fyrir Álhellu 7 er grunnmynd 2. hæðar á síðu 3 í sex síðna samþykkta PDF-inu.
  Ef spegillinn skilar engu eða hús og hæð eru óviss skaltu færa staðinn í
  handvirka eftirfylgni á Verkefnalistanum og halda áfram með næsta hús.
  Uppfærðu fyrirliggjandi verk fyrir sama fyrirtæki og sama blað ef það finnst.
- **Gæði og staðfesting:** geymdu frumrit PDF/TIFF þegar það fæst og notaðu
  óskorna mynd í réttri pixlastærð fyrir merkingarnar. Staðfestu hæð og síðu
  áður en vistað er. Verndaðu skurð, hnit og merkingar við færslu í geymslu.
  Ljúktu staðnum þegar hver valin hæð opnast úr Supabase í Teikningum. Ef
  sjálfvirk vistun er ótiltæk skaltu skila frumskjali og ástæðu í eftirfylgni.
- **Skil fyrir lotu:** póstnúmer, fyrirtæki, hæðir/síður og staða
  **Vistað og prófað**, **Bíður spegils** eða **Handvirkt**, ásamt ástæðu þegar
  verk er opið. Athugaðu opin verk áður en næsta lota er valin.

## Að finna teikningar af hvaða húsi sem er (Reykjavík)

Þegar vantar grunnmynd af húsi — fyrir úttekt, brunahólfun eða mælingu:

1. **Heimilisfang → landnúmer:** flettu upp á geo.fasteignaskra.is/landeignaskra
   (t.d. „Sogavegur 92" → Auðkenni L107967 → landnúmer 107967).
2. **Landnúmer → aðaluppdrættir:** leitaðu með landnúmerinu (án L) á
   skjalasafn.reykjavik.is/fotoweb/archives/5000-Aðaluppdrættir/?q=LANDNÚMER.
   Röðin er yfirleitt: fyrsta skjal = yfirlit/skráningatafla, nr. 2 = kjallari,
   svo 1. hæð, 2. hæð … eftir hæðafjölda. Flipar: Mæliblöð, Lóðateikningar,
   Séruppdrættir eru þarna líka.
3. **Inn í TurboPaint:** opnaðu skjalið → File details → Permalink (copy-takki)
   → Ctrl+V á TurboPaint-borðið (eða „Af slóð"). Teikningin birtist; kvarðaðu
   með Kvarða-tólinu (K) á þekktri lengd.
4. Skráðar stærðir eignar: hms.is/fasteignaskra (einingar, merkingar,
   brunabótamat) og geo.fasteignaskra.is (lóð).

**Safnið raðar á LÓÐ, ekki hús.** Leit að einu númeri skilar líka blöðum nágrannahúsa á sömu lóð, og þannig komust blöð af röngu húsi inn á
staði (yfirferð á 257 stöðum 26.12.2026). Áður en blað er sett inn:
- **Lestu nafnreitinn á blaðinu sjálfu:** gata, húsnúmer og hæð. Hann ræður. Reiturinn „gata" í safninu er oftast réttur en stundum aðeins heiti lóðar.
- **Berðu saman alla slóðina.** Skráarheiti endurtaka sig milli mappa, svo sama nafn er ekki sama blað.
- **Hús á horni** getur átt blöð undir hinni götunni. Það er ekki rangt hús fyrr en það er staðfest.
- **Berðu hæðina saman líka:** kjallari, jarðhæð og 1. hæð hliðrast oft um eina.
- **Þegar mörg blöð eru lesin í einu:** litlir skammtar og nokkur viljandi röng blöð með, svo sjáist hvort lesturinn grípur þau.

## Teikningar utan Reykjavíkur — og hraðleiðin fyrir öll sveitarfélög

Ein uppfletting dugar fyrir Reykjavík, Hafnarfjörð, Kópavog og Garðabæ (mælt 04.10.2026) — og síðan 19.10.2026 líka
Seltjarnarnes (1100), Mosfellsbæ (1604, skrár að mestu .tif → niðurhal) og Reykjanesbæ (2000, map.is/reykjanesbaer,
PDF á teikningar.rnb.is). Þessi þrjú eru „bein kortasjá": Kjarni þekkir ekki sveitarfélagsnúmerið, teikn-listi spyr
map.is beint með heitinr HÚSSINS (heitinumer=0 skilar engu þar). Nýtt sveitarfélag á map.is = ein færsla í `MAPIS_SVF`
(teikn-listi) og `MAPIS` (hus-upplysingar) + hýsill skránna í BEINIR/HYSLAR (teikn-pdf, teikn-blad, fasteign-opin) —
sjá f3b4dc07 (Reykjanesbær) sem fyrirmynd.

1. **Heimilisfang → eign:** `GET slokkvitaeki.netlify.app/.netlify/functions/teikn-listi?heimilisfang=<heimilisfang>`
   (eða kjarni beint: `slokkvitaeki.vercel.app/api/turbopaint/teikningar?heimilisfang=…`).
   Reykjavík skilar `heimild:"reykjavik"` + `landnr`; hin sveitarfélögin `heimild:"map.is"` + `landnr`, `heitinr`, `svf`
   (Hafnarfjörður = 1400). Heimilisfang í þágufalli („Hátúni 10c") finnst oft ekki — leitaðu þá á nefnifalli.
2. **Eign → teikningar:** Reykjavík `?landnr=…`; map.is **`?landnr=…&heitinr=…&svf=…`** (án heitinr: „Heitinúmer vantar").
3. **Veldu rétt blöð.** Listinn er langur (Norðurhella 17: 75 skjöl, 33 merkt grunnmynd). Aðeins **aðaluppdrættir** gilda
   fyrir staðsetningar: Reykjavík `tegund = "Aðaluppdrættir"`, Hafnarfjörður `"Bygginganefndarteikning"`. Burðarvirki,
   Raflagnir og Lagnateikningar eru líka „grunnmyndir" — slepptu þeim. Taktu nýjustu gildandi (`urelt:false`, `dags`)
   grunnmynd hverrar hæðar; `lysing` segir hæðina („Grunnmynd 2. hæð, brunaskýrsla" — brunaskýrslublaðið er gulls ígildi,
   þar stendur hvar slökkvitæki og slöngur eiga að vera).
4. „Sækja teikningu" í teikningaglugganum gerir þetta sjálft og sýnir aðaluppdrætti fyrst (374).

**Skönnun eða vigur?** Skiptir öllu fyrir hvað hægt er að gera. Vigur-PDF úr CAD (Fiskislóð 41: 0,4 MB, ~22.000
línuslóðir) gefur hnífskarpa veggi beint úr skjalinu („Skýrari veggir" les þá). Skönnun (Norðurhella 2016: CCITT-mynd í
PDF; Skútuvogur 4 og Miðgarður: 10 MB / TIF) er ein mynd — engir vigurveggir, sjálfvirkur skurður og veggjagreining
ruglast á rammanum og suðinu. Hraðpróf: telja `/Subtype /Image` og `l`/`m`-skipanir í efnisstraumunum — ein mynd og
0 línur = skönnun.
