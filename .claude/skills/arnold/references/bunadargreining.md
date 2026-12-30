# Búnaðargreining — búnaður lesinn af teikningum, vistaður fast á staðnum

Agnar 19.10.2026 (Álfhella 9, Kvarnir ehf. 1871): „Þetta er í raun alveg nýr feature — Búnaðargreining — mátt skrá
þessa verkaðferð í Arnold" og „vista þessar niðurstöður … svo þetta sé fast og þurfi ekki að leita aftur".

**Hvað hún er:** hvert slökkvitæki, slöngukefli og (ef teiknað) reykskynjari staðarins, lesið af **samþykktum
aðaluppdráttum**, með auðkenni (S1, BS1, SLT1 …), hæð, staðsetningu í orðum og tegund — ásamt brunavarnatexta
hönnuðar orðrétt, heimildaskrá (hvaða blöð gilda, hver eru eldri útgáfur) og athugasemdum. Vistað í töflunni
`bunadargreining` og á merkjum Teikningar, svo engin þörf er á að leita aftur.

## Hvert textinn fer — og hvert ekki (16.12.2026)

Greiningin, samantektin meðtalin, fer í `bunadargreining` (`athugasemdir`, `texti`, `heimildir`). Hún fer **ALDREI í
minnisreit fyrirtækisins** (`fyrirtaeki.banner_note` / `plan_note`, „Ferðanóta“): hann er stutt úttektarminni
starfsfólks og sést á verkstæði, í bílstjóra og á listum. 14.–15.12.2026 lentu 73 samantektir þar. Grunnurinn hafnar
slíkum texta síðan (`sql/2026-12-16_nota_greiningarvorn.sql`); skrifaðu hann ekki í styttri bútum framhjá vörninni.

## Orðfar — textinn á að skiljast í fyrsta lestri (16.12.2026)

Agnar 16.11.2026: „laga stafsetningu í búnaðargreiningu … varla hægt að skilja hana." `athugasemdir`, `tki[].stadur`,
`tegund`, `heimildir` og `tillogur.nota` eru lesin af starfsfólki og kúnnum, ekki af næstu lotu.

1. **Eitt atriði í hverri athugasemd**, 1–2 stuttar setningar, mest um 240 stafir. Það sem þarf að gera fremst
   („Athuga á staðnum: …“), skýringin á eftir.
2. **Engin vinnuorð lotunnar:** yfirlag, sniðmátsleit, textalag, vigur-PDF, dílar, hnit, skráar- eða dálkaheiti,
   `nytt:false`, „tvítalning“. Aðferðin fer í `af` eða hvergi.
3. **Skammstafanir af teikningu** (ÚT, BS, HSL, NL) skýrðar í fyrsta sinn: „ÚT (útgangsmerki)“.
4. **Kröfur á mannamáli:** ekki „26 A lágmark = 2 × 13A á hæð“ heldur „tvö slökkvitæki (13A eða stærri) á hæð uppfylla
   lágmarkið“. Útreikningurinn býr í `tillogur.krofur[].reikn`.
5. **Stafsetning:** anddyri, krafan, þvergangur.

| Ekki | Heldur |
|---|---|
| „Yfirlag staðfest, sniðmátsleit fann 9 af 10.“ | „Táknin eru talin og borin saman við teikninguna. Eitt gæti vantað — athuga á staðnum.“ |
| „6 skráð tæki án staðsetningar → greining án Nýtt-merkja.“ | „Sex tæki eru skráð á staðnum en ekki er vitað hvar þau eru.“ |
| „R-tákn túlkuð, skýring vantar.“ | „Stafurinn R á teikningunni er lesinn sem reykskynjari. Teikningin skýrir hann ekki.“ |

`bgr_verk.cjs yfirlag` og `vista` prenta `ORÐFAR —` línur (`verk/malfar.cjs`): lagaðu þær og keyrðu aftur.

## Hvar hún býr

| Hluti | Staður |
|---|---|
| Vistaða greiningin | tafla `bunadargreining` (sql/bunadargreining.sql) — ein virk röð á `company_id`; „Greina aftur" setur `fjarlaegt_at` á þá gömlu. Engin eyðing. |
| Merkin á teikningunni | `teikning_bord.haedir[].markers[]` — Nýtt-merki `{unitId:'n:<lettvatn|slanga|…>:<id>', x, y, nytt:true, tegund, stada:'bid'}` + **`audkenni`** („S1") og **`stadur`** („Kaffistofa (0103), við flóttahurð"). Frumdílar heila blaðsins. |
| Listi við hverja hæð | 456 — undir spjaldi hverrar hæðar á prófílnum og í hliðardálki stóru sýnarinnar; auðkennin við punktana (slöngur bláar). |
| Spjaldið „Búnaðargreining" | 474 — undir hæðaspjöldunum: samantekt, athugasemdir, heimildir (yfirstrikað = eldri útgáfa), Brunavarnatexti, Skýrsla (PDF), Prenta, Greina aftur. |
| Skýrslan (PDF) | Viðhengi fyrirtækisins (111, `company_attachments`). **Ekkert ártal í skráarnafni** — annars merkist hún sem úttektarskýrsla ársins. |
| Teikning-glugginn | 433 — nafn merkis sýnir „S1 — Kaffistofa … · Nýtt · Léttvatn"; `audkenni`/`stadur` fylgja þegar búnaður er tengdur skráðu tæki. |

## Verkaðferðin (handlesin — Claude/Arnold)

1. **Finndu ÖLL aðaluppdráttarblöð staðarins** (teikn-listi; Hafnarfjörður `?landnr=&heitinr=&svf=1400`).
   - **Sami matshluti getur átt fleiri en eina útgáfu.** Álfhella 9: 2012 (VEGA) og 2020 (PPverk, „breyting á innra
     skipulagi") — bæjarsafnið merkir hvoruga úrelta. Sannreyndu með skráningartöflu: sama landnr, sami matshluti,
     sami grunnflötur, sama eign (0101) = sama hús; nýjasta samþykkta útgáfan gildir. Staðfestu með yngra skjali
     (mhl 02-blaðið 2026 sagði mhl 01 = 733 m² = 2020-talan).
   - **Fleiri en eitt hús á lóð = matshlutar** (mhl 01, mhl 02 …), hvert með sín blöð og sinn brunavarnatexta.
     Agnar sér það sem „2 húsnæði" — segðu skýrt hvort er: tvö hús, eða tvær útgáfur af sama húsi.
2. **Lestu skýringarnar (legend) á hverju blaði ÁÐUR en táknin eru túlkuð.** Táknin eru mjög mismunandi:
   | Tákn | Merking | Hvar séð |
   |---|---|---|
   | `[S]` í ramma | **slökkvitæki** | Álfhella 9 (VEGA 2012, PPverk 2020): „S Slökkvitæki" |
   | `[S]` í ramma | **segulloki** (!) | Trönuhraun 10 — TurboPaint `bunadur-lestur.ts` flokkar S sem segul |
   | `[BS]` / `BS` + spírall | brunaslanga / slöngukefli | Álfhella 9 |
   | `SLT` (oft lágstafir `slt`) | slökkvitæki | Álfhella mhl 02 (2026), Skútuvogur 4 |
   | `HSL` | handslökkvitæki | DRA ehf |
   | `HL` | **handlaug** (EKKI slökkvitæki) — lítill ferhyrningur með krana við baðherbergi gistiherbergja; sama blað: `HST` = handslökkvitæki, `GN` gólfniðurfall, `LR` loftræsing, `BO` björgunarop | Skjaldbreið 2019 (skýringartexti blaðsins), Plaza, Miðgarður |
   | `HST` (rauður texti, ekkert tákn, ekki í skýringum) | handslökkvitæki — „sama og ST" (Agnar 19.10.2026) | Skútuvogur 4 (2025); við rafmagnstöflu = 5 kg kolsýra skv. brunahönnun |
   | rautt slökkvitækistákn með **`L`** inni í | slökkvitæki, léttvatn | Skútuvogur 4 (2025) — stafurinn er í textalaginu, rauður (#ed1f24) |
   | `BRSL` + spírall | brunaslanga; `BRSL SLT` = hvort tveggja á sama stað | Skútuvogur 4 |
   | `[R]` | reykskynjari | flest blöð — aðeins skráð, ekki okkar búnaður nema samningur nái til |
   | `[BV]` | stjórnstöð brunaviðvörunarkerfis | Álfhella 9 — upplýsingapunktur |
   | `ÚT` + ör | merktur útgangur / flóttaleið | flest blöð |
   Sama bókstafur getur þýtt sitthvað eftir hönnuði — **skýringarnar ráða, aldrei forsendan**.
3. **Lestu staðina.** Vigur-PDF: textalagið (PyMuPDF `get_text('words')`) gefur nákvæm hnit — leitaðu að táknorðum
   (`slt`, `SLT`, `HSL`, `BRSL`). Skönnun (Hafnarfjörður 1-bita, 200–300 dpi): teiknaðu í 200 dpi, skerðu í
   skarast flísar (~2000 px) og lestu hverja; staðfestu óljósa punkta með nærmynd. Skráðu hnit í dílum myndarinnar
   og varpaðu í **díla ramma blaðsins** (`frum` hæðarinnar: lengri hlið 6000 á PDF sem pdf.js teiknar, 6006 á JPEG Skjalasafns Reykjavíkur).
4. **Berðu saman við texta hönnuðar.** Byggingarlýsing / brunahönnun ræður (723/2017 3. gr.): „tvö slöngukefli sem
   ná um allt húsið … handslökkvitæki við slöngukeflin og á öðrum völdum stöðum" — fjöldinn á teikningunni á að
   stemma. Tegund: notaðu það sem textinn segir („6 L léttvatn, 5 kg kolsýra við aðalrafmagnstöflu"); segi hann ekkert,
   merktu tegundina sem **tillögu**. Tæki sem textinn nefnir en teikningin sýnir ekki (CO2 við töflu sem er ekki
   teiknuð) → í listann **án hnita**, „staðsetja á staðnum". Aldrei giska á stað.
5. **Staðsetning í orðum** fyrir hvert tæki: rými + rýmisnúmer + kennileiti („Lager/geymsla (0102), gafl við útgang
   — ofan við dyr, við BS2"). Það er það sem tæknimaðurinn les á staðnum.
6. **Vistaðu þrennt:**
   - `teikning_bord`: hæðir (skurður að húsinu, `sjalf:false`, `syn.fest:true`) + Nýtt-merki með `audkenni` og
     `stadur`. Ný röð aðeins ef engin er til; annars skilyrt á `updated_at` (Agnar gæti verið að vinna í henni).
   - PDF-skýrsla (búnaðartafla með hakreit „Uppsett", merktar hæðir, brunavarnatextinn orðrétt, heimildir,
     fyrirvari) → Viðhengi með appinu sjálfu (`CompanyAttachments.upload`, aðeins þau skrif hleypt út).
   - `bunadargreining`-röð: `tki`, `texti` (kaflar, `lykill:true` á slökkvitækja-/þjónustusamningsmálsgreinum),
     `heimildir` (`gildir:false` + skýring á eldri útgáfum), `athugasemdir`, `samantekt`, `skyrsla`.
7. **Sannreyndu á lifandi síðu með skrif lokuð** (`../verkferli/prof-an-skrifa.md`): hæðirnar opnast, merkin á réttum
   stað, listinn og spjaldið birtast, ekkert skrifað.

Skriftur (fyrirmyndir, allir staðirnir): `../scripts/bunadargreining/` (README þar). Álfhella 9 (`alfhella-9/`) — `merkja.py` (hnit → 6000-rammi + merktar myndir),
`vista_bord.cjs`, `merkja_texta.cjs` (audkenni/stadur á merki, skilyrt), `bua_pdf.cjs` (HTML → PDF í Chromium),
`vista_vidhengi.cjs` (PDF í Viðhengi um appið), `vista_greiningu.cjs` (röðin).

## Sér teikning, útgangar og brunakerfi (Agnar 19.10.2026)

„Að það merkist líka inn á sér teikningu" · „að svona búnaðargreining sé svoldið sér, úr því sem stendur í
gögnum/teikningum" · „merkja inn neyðarútganga … ef það eru brunakerfisteikningar/upplýsingar að merkja það allt inn".

- **Teikning greiningarinnar** = blöðin sem greiningin las, ÓHÁÐ Teikningu staðarins: `bunadargreining.teikningar`
  `[{id, nafn, mynd, frum:{b,h}, skurdur, heimild}]`, hver staður `tki[].blad` + `bx/by` (dílar þess blaðs). `mynd` = teikn-mynd
  (PDF Teikningar) eða hrein JPEG í opinberu fötunni `turbopaint/bunadargreining/<cid>/…` (CORS * → 456 setur
  `crossOrigin` svo prentun virki). 474 sýnir spjald á blað, stóra sýn með flokkuðum lista, og Prenta notar þau.
- **Flokkar** `tki[].flokkur`: (tómt) = slökkvibúnaður (rautt / slanga blátt), `flotti` = ÚT (grænt; `tegund` Útidyr /
  Flóttaleið innanhúss), `brunakerfi` = skynjarar, handboðar, stjórnstöð/útstöð (fjólublátt, hitaskynjari appelsínugult).
  ÚT og brunakerfi eru `upplysingar:true` — teljast ekki með slökkvitækjum og fara ekki í „Ekki á Teikningu".
  `samantekt` fær `utgangar, flottaleidir, reykskynjarar, hitaskynjarar, handbodar`.
- **ÚT úr vigur-PDF:** orðið „ÚT" í textalagi (dulkóðað letur → afkóða). Útidyr = nærri útvegg (mörk mæld á blaðinu),
  annars flóttaleið innanhúss; staðurinn = næsta rýmisheiti (sía tölur, „m²", BRSL/SLT, athugasemdir).
- **ÚT/R úr 1-bita skönnun:** sniðmát klippt úr skýringum blaðsins (0/90/270°, þröskuldur ≈ 0,62, NMS). **[S] passar við
  R-sniðmátið** (Álfhella: 2 „R" voru slökkvitæki) — staðfestu alltaf með augunum; ÚT getur tvíteljast (sameina ≤ 70 dílar).
- **Brunakerfisteikningar** eru séruppdrættir rafhönnuðar (Reykjavík: `seruppdrattir?listi=1&landnr=` flokkur `raf`, titill
  í titilreit t.d. „Brunakerfi og neyðarlýsing 1.h"). Skútuvogur 4: Voltorka BN055104 bl. 13–16 (02.03.2020), 1:50, hver hæð
  á tveimur blöðum (norður/suður) sem skarast. Aðferð: sniðmát R/H/HB úr skýringunum (þröskuldur 0,70/0,74/0,70, 0/90/270°),
  skýringareitur felldur (H+R+HB í lóðréttri röð), blöðin **skeytt** (hliðrun milli para með matchTemplate á Canny-brúnum,
  ≈1800 dílar lóðrétt) og tvítekningar í skörun felldar (≤ 60 dílar). Bjöllur/neyðarljós/ÚT-ljós: sniðmát of almenn →
  ekki talin. **Varpa EKKI á nýrra aðaluppdrátt** þegar innrétting breyttist (stilling á daufum skönnunum gaf kvarða
  0,72–1,29 — ónothæf); sýndu blaðið sjálft sem eigið spjald, merkt „innrétting FYRIR breytingu".

## Takkinn „Búnaðargreining" í takkaröð prófílsins (Agnar 20.10.2026)

Fyrir framan Teikning-takkann (í stað Þjónustusamnings, sem er nú í ⋯-valmyndinni, 405). **Ýtt á hann: er greining til → hún opnast í glugga** (Skýrsla · Brunavarnatexti · **Prenta** · Greina aftur) — **annars setur kerfið hana af stað** og glugginn sýnir útkomuna. Grænt hak á takkanum þegar greining er til. Sami takki er í Brunahólfi (prófíllinn er innfelldur).

**Lesturinn sjálfur (474 `lesaUrTeikningu`):** þegar engin merki eru á hæðum Teikningar les takkinn táknin úr TEXTALAGI aðaluppdráttarins með pdf.js (snúningur síðunnar meðtalinn): `SLT`/`HSL`/`HST` = handslökkvitæki, `BRSL` = slanga, `ÚT`, og — aðeins ef **skýringin stendur á sama blaði** („Handslökkvitæki", „Brunaslanga", „Reykskynjari") — `SL`, `BS`, `R`. Skýringarlínur (tákn með lýsingu hægra megin) eru ekki taldar; `ÚT` aðeins ef allur textahnúturinn er „ÚT" (ekki orð í setningu); **björgunarop (BO) eru EKKI lesin** (Agnar: „þarf ekki að vera þarna"). Rými: sú lárétta röð rýmisnúmera (≥ 3) sem er næst miðgildi táknanna, nálægasta númer í x (nálægasta númer í tvívídd valdi tæknirými í horni). Hæð verður að eiga PDF-heimild: `image_url` = teikn-mynd-slóð PDF (`&sida=N` fyrir síðu í setti) eða `haedir[].pdf = {url, sida}` á hreinni JPEG-hæð. Skráð tæki á staðnum → engin Nýtt-merki (tvítalning), hönnunarstaðirnir fara aðeins í greininguna. Skönnun án textalags → tenglar á TurboPaint eins og áður. „Greina aftur" heldur nú ÚT/brunakerfi, hönnunarstöðum utan Teikningar, texta, heimildum, blöðum og skýrslu.

**Besta blaðið:** nýjasti **[INNSIGLAÐ] aðaluppdráttur** með eigin skýringum (Suðurhella 5: SL/BS/R/ÚT/BO, REI/EI, „Skýringar" + byggingarlýsing á blaði 3) segir allt — vigur með textalagi, einn skjal í setti (síða 1 = 1. hæð, síða 2 = 2. hæð/milliloft). Leitaðu hans FYRST í teikn-listi (`tegund: Bygginganefndarteikning`, nýjasta `dags`); 2016–2018-blöð (skönnuð, engin textalög) eru eldri útgáfa.

**Prentanlegt skjal:** ein síða án blaðaskiptingar (sími + prentun): samantekt (fjöldi á hæð og í heild) efst, húsmynd prófílsins í hægra horni, báðar hæðir fyrir neðan (`sudurhella-5/pdf_ein.py`) → Viðhengi.

**Stór sýn blaðs greiningarinnar:** músarhjól þysjar að bendlinum, dráttur færir (klípa á snertiskjá), tvísmellur núllstillir; sía á Slökkvibúnað / ÚT / Brunakerfi (allt kveikt sjálfgefið, ekkert vistað). **Prenta:** há blöð (hlutfall > 0,7, t.d. Skútuvogur 4) standa hlið við hlið á forsíðunni, brunakerfisblöð aftast; heimild skynjara (séruppdráttur) í línu á forsíðu. Skútuvogur 4 (661) fékk sömu ein-síðu skýrslu 20.10.2026.

**Merkjastærð:** Nýtt-merki á 50 m löngu húsi urðu of stór (sjálfvirkt 56 px á 3.951 px breiðum skurði) → `haedir[].stimpilStaerd` 26.

## Sjálfvirki takkinn („Greina búnað" í 474)

Les **ekki** táknin sjálfur — lesturinn býr í TurboPaint (kjarni, `kjarni.vercel.app/kjarni/turbopaint`):
- „Búnaður af teikningu" (Slökkvitæki-hamur): OCR (tesseract í vafra, lárétt ~75 s; eða RapidOCR á brúnni,
  `merki-ocr`) → `slt-brsl.ts` les SLT / HSL / BRSL (+ spírall slöngukeflisins í blekgrímunni), BO, ÚT. Vistar
  **ekkert** fyrr en „Vista í úttekt" — þá verða ótengd tákn Nýtt-merki.
- Rammastafir R/S/H/B (`bunadur-lestur.ts`) eru aðeins á grein `claude/turbopaint-merki-lesari` (ósameinuð 19.10) og
  túlka `[S]` sem segulloka — rangt fyrir Álfhellu-blöðin. `[BS]` er ekki lesið.
- „Sjálfvirkt" (`?sjalfvirkt=1`) keyrir allt verkferlið (skurður, veggir, hurðir, EI, tæki) og **endurgerir veggi**;
  finnist engir veggir vistast ekkert, ekki heldur tækin. Þess vegna ræsir Búnaðargreining það ekki.

Takkinn tekur því merkin sem ERU á hæðunum (úr TurboPaint-lestri eða dregin inn), og:
1. skráð tæki fá tegund/stærð/raðnúmer úr `uttaeki` (brunaslanga → BS);
2. auðkenni þar sem vantar: S (slökkvitæki), BS (slanga), R (skynjari), framhald af hæsta númeri, hæð fyrir hæð,
   ofan frá — **handlesin auðkenni/staðir haldast**;
3. staður þar sem vantar: næsta rýmisheiti úr textalagi vigur-PDF („Nálægt: smiðja"); skönnun → enginn staður;
4. brunavarnir úr byggingarlýsingu (468: `fasteign_greining` 'eign' → `gogn.bygg.brunavarnir.efni[].daemi`);
5. vistar merkin (skilyrt á `updated_at`) og nýja `bunadargreining`-röð.
Engin merki → tenglar „Lesa búnað í TurboPaint · <hæð>" (`?uttekt=<cid>&haed=<id>&b=&h=`).

Handlesin greining (Claude/Arnold) er alltaf betri á skönnunum: hún les skýringarnar og orðar staðinn.

## Þegar Teikningin notar ekki gildandi blað (Skútuvogur 4)

- **Athugaðu alltaf hvort til er nýrra samþykkt sett** en það sem Teikning staðarins notar. Skútuvogur 4: Teikningin var á
  blöðum 11.10.2022 (fyrri notkun: verkstæði, þrif á bílum), en „Teikningasett" samþykkt 09.12.2025 (USK25050395) breytti
  MHL 2 í verslun Álfaborgar. Stimpill byggingarfulltrúa á blaðinu („Aðaluppdrættir Samþykkt …") sker úr.
- **Skiptu ekki um blað undir merkjum Agnars** — merkin hans eru í frumdílum gamla blaðsins. Varpaðu hönnunarstöðunum á
  gamla blaðið í staðinn: bæði 1:100, svo kvarði ≈ 1 og hliðrun; `matchTemplate` á Canny-brúnum (30 dpi, kvarði 0,90–1,10)
  gaf s = 1,015 / 0,995. **Sannreyndu stillinguna** á táknum sem eru á sama stað á báðum blöðum (BRSL-staðirnir voru
  óbreyttir milli 2022 og 2025 og lentu hver ofan á öðrum).
- **Skráð tæki = ENGIN Nýtt-merki.** Álfaborg á 16 skráð tæki; hönnunarstaður án tækis á teikningu er „Ekki á Teikningu"
  í greiningunni (474 sýnir listann), ekki nýtt tæki — annars tvítalning. Merki sem stendur ≤ 2,5 m frá hönnunarstað fær
  `audkenni`/`stadur` (skilyrt á `updated_at`); hin fá ekkert og eru nefnd í athugasemdum.
- **Dulkóðað textalag:** 2025-blöðin nota letur sem hliðrar ASCII um +29 („6N~WXYRJXU" = „Skútuvogur"), íslenskir stafir á
  eigin sætum (0xe8 ð, 0x69 á, 0xa0 æ, 0x74 í, 0x79 ó, 0x7e ú, 0x7c ö, 0xec þ, 0xea ý, 0x70 é, 0xcb Í …). Afkóðunin er í
  `../scripts/bunadargreining/skutuvogur-4/afkoda.py`; brunavarnatextinn og rauðu táknstafirnir lásust þannig nákvæmt.

## Gildrur sem mældust 17.11.2026 (Benni/Nesdekk-lotan)

- **Sjálfvirka greiningin getur skrifað RUSL og hún leysir handlesna greiningu af hólmi.** Krókháls 9 (532): Turbo-takkinn bjó til
  greiningu id 60 með 8 atriðum merktum „Handslökkvitæki" sem báru `tegund` „Segulloki · í bið" — hún las Nýtt-segullokamerki sem
  slökkvitæki og skilaði 0 blöðum, 0 texta, 0 heimildum. Breiðhöfði 13 (219): sjálfvirk greining id 59 (05.11) leysti af hólmi
  handlesna id 58 (04.11) og tapaði ORÐUÐUM staðsetningum og þremur af fjórum heimildum. **Áður en tölum virkrar greiningar er
  treyst: lestu `af`, `tegund`, fjölda blaða/heimilda.** Handlesin greining er alltaf betri á skönnunum.
- **Innskráningarhliðið stöðvaði PDF-gerð á ÖLLUM stöðum.** `pdf_ur_appinu.cjs` og `vista_vidhengi.cjs` opna appið í hausalausum
  vafra; hliðið sendi þá á `innskraning.html` og `#co-bgr` / `window.CompanyAttachments` fundust aldrei (90 s timeout). Lagað með
  `/api/hub-adgangar` → 404, sama leið og teikningaprófin nota (commit 908a086a).
- **Samnefnt viðhengi er ekki yfirskrifað — og `skyrsla` lítur samt út fyrir að hafa tekist.** `vista_vidhengi.cjs` hefur engan
  yfirskriftarrofa: finni hún skrá með sama nafni prentar hún „þegar til — ekkert gert" og `skyrsla` prentar ENGU að síður
  línuna „Viðhengi: … (370 KB) | … (381 KB)" — sem er listi yfir skrárnar sem FYRIR eru. Mælt 17.11.2026: Dalshraun 10 fékk
  þannig enga uppfærða skýrslu (gömlu skrárnar frá 29.10 stóðu eftir, 12 atriði, þótt ný greining hefði 19), og ég las
  útprentunina ranglega sem árangur. **Staðfestu á `storage.objects` (fatan `samningar`, `company_attachments/<cid>/`) hvort
  skráin er í raun ný** — berðu saman `created_at`, ekki bara nafnið. Að skipta út = eyða skjali viðskiptavinar → spyrja Agnar.
  Undantekning (28.12.2026): PDF sem við bjuggum til og reyndist rangt má endurgera á sömu slóð með `almennt/skipta_pdf.cjs --fra <dagur>`;
  það snertir ekkert eldra en `--fra` og geymir gamla eintakið.
- **Endurteiknuð blöð.** Dalshraun 10 (1853): þrjú af fjórum blöðum á Teikningu eru endurteiknuð (blaðið segir sjálft
  „Endurteiknað (ChatGPT) … brunahólfun ekki merkt"). Herbergjaskipan stemmdi við samþykkta aðaluppdrætti 1991, en uppruni
  brunavarnamerkjanna er óstaðfestur. Lestu alltaf hvað blaðið segir um sjálft sig áður en tákn af því eru talin.
- **Álmur verða að standa í hæðarheitinu.** Landspítali Fossvogi (1911): hæðir hétu „Kjallari" og „6. hæð" en titilreitir blaðanna
  sögðu „E-ÁLMA GRUNNMYND KJALLARI BREYTTUR" og „E-ÁLMA GRUNNMYND 6.HÆÐ STÆKKUN" — endurnefnt 17.11. Húsið hefur a.m.k. A-, B-, E-
  og G-álmu; G-álma (bráðamóttakan) á enga hæð á borðinu. Tæknimaður finnur ekki álmu sem starfsfólkið kallar öðru nafni.

## Viðmiðunarstaðir

| Staður | company_id | Greining | Athugasemd |
|---|---|---|---|
| Kvarnir ehf., Álfhella 9 | 1871 | id 1, 19.10.2026, handlesin | mhl 01 (2020-skönnun, [S]/[BS]) 7+2 tæki, mhl 02 (2026 vigur, slt) 4; CO2 utan teikningar; 2012-útgáfan eldri |
| Álfaborg, Skútuvogur 4 | 661 | id 2, 19.10.2026, handlesin | sett 2025 (vigur, dulkóðað textalag): 15 slökkvitæki (12 „L" + 3 HST) + 5 BRSL; skráð 11 + 5; 3 af 7 merkjum á hönnunarstað; Teikning enn á 2022-blöðum |
| ProLan - Suðurhella 5 | 1875 | id 4, 20.10.2026, **sjálfvirkt úr textalagi** (staðfest handtalið) | aðaluppdráttur 15 023 samþ. 17.09.2025 (útg. F/E): 17 SL (11 + 6 á millilofti) + 6 BS (20 m) + 12 ÚT + 19 R; bil 0104 aðeins eitt SL; tegund tillaga (duft 6 kg); engin tæki skráð → 23 Nýtt-merki á Teikningu; ein-síðu PDF í Viðhengi |
| Garðyrkjufélag Íslands, Síðumúli 1 | 1198 | id 5, 20.10.2026 | aðaluppdráttur 08.12.2020 (skönnun, 3 hæðir á einu blaði): **ÚT 15** (6+5+4) + 2 „!“ (stjórnstöð/útstöð, engin skýring); **slökkvitæki EKKI teiknuð** („staðsett í samráði við SHS“) → 6 TILLÖGUR (2 á hæð við stigagang/útgang, 165.BR1); skráð 3 tæki án staðar; brunakerfisteikning finnst ekki í skjalasafni; hvaða hæðir félagið notar óstaðfest; séruppdrættir (5004) = lagnir/raf/burður 1981–2022 |
| Heimaleiga - Máni Apartments, Laugavegur 18 (3.–6. hæð) | 869 | id 7, 20.10.2026 | aðaluppdrættir 24.04.2018 (blað 3/7 + 4/7, skönnun; verk 200801003, rev. C: opnað milli Laugavegs 18 og Vegamótastígs 7 vegna flóttaleiða): **ÚT 14** (3+4+4+3; ÚT = „útljós og neyðarlýsing“), **engin SL/BS/R teiknuð**, byggingarlýsing: „sjálfvirkt brunaviðvörunarkerfi í öllu húsinu“; 54 léttvatn skráð án staðar → engin Nýtt-merki, `teikning_bord` ósnert; skráin (54 léttvatn) ≠ júlí-2025 úttektin (52 + CO₂ + 1 slanga). Ein-síðu PDF (4 hæðir hlið við hlið) + hver hæð á sér blaði í Viðhengi. **Gildra:** `gogn.py` skrifaði JSON í cp1252 → „�“ í staðsetningum í DB (lagað með `vista.cjs --uppfaera`); `json.dump(..., open(f, 'w', encoding='utf-8'))` er skylda |
| Heimaleiga - Ice Apartments, Laugavegur 1 (bakhús MHL 04) | 1484 | id 10, 21.10.2026 — **fyrsta verkið úr verkhringrásinni** (`bgr_verk.cjs`) | aðaluppdrættir 1.02 (08.09.2015) og 1.03 (01.03.2016), skönnun, engin skýring á blaði: **20 ÚT** (6+6+6+2, líka við björgunarop) + **15 R** (túlkað reykskynjari, skýring vantar) á kjallara (jarðhæð bakhúss) og 1.–3. hæð; engin SL/BS; 8 skráð tæki án staðar → greining-only; 2 PDF í Viðhengi |
| Bílabúð Benna, Krókháls 9 | 532 | id 65, 17.11.2026 — **vigur með dulkóðuðu textalagi (+29)** | 115 atriði á 3 hæðum: 17 HSL + 59 R + 39 ÚT (kjallari 7/25/16, 1. hæð 7/27/17, milligólf 3/7/6). Aðaluppdrættir RCM 20.07.2023 (samþ. 15.08.2023, USK23060184); byggingarlýsing G001 ber TÁKNASKÝRINGU (HSL/R/ÚT/NL/BO) — lestu hana fyrst. Blöðin eru A+B-helmingar sem voru saumaðir saman (sjá `sameina-blod.md`), svo hvert blað þurfti að skrá á ramma sameinuðu myndarinnar (kvarði 0,8175/0,8525, 7 af 8 sniðmátum sammála). Raflagna-séruppdrættir BN057064/BN043725 skráðir en merktir ógildir. **Hönnun sýnir 17 slökkvitæki, skráð eru 13 (+4 slöngur) — ÓSTAÐFESTUR mismunur.** Slöngutákn eru spíralar án texta og fundust ekki. Leysti af hólmi sjálfvirka id 60 (8 segulloka talda slökkvitæki) |
| Nesdekk, Breiðhöfða 13 | 219 | id 64, 17.11.2026 — **vigur, tvöföld staðfesting** | Gildandi gögn eru teikningasett samþ. **28.10.2025** (USK24040063, Arkiteó) með textalagi; borðið situr á ÚRELTRI 2018-skönnun (Tvíhorf) — blöðin tvö eru sér blöð greiningarinnar, borðið ósnert. Táknin úr textalaginu gáfu NÁKVÆMLEGA sömu 20 tákn og handlesturinn 2022 (innan 44 díla). 50 atriði: 11 slökkvitæki + 5 slöngukefli (skráð tæki talin, hönnunarstaður án tækis tvítelur ekki) + 16 ÚT + 16 R + 1 bjalla. R-tákn eru TÚLKUN (engin skýringartafla á blaði) og merkt sem slíkt. Leysti af hólmi sjálfvirka id 59 (tómir staðir, garbled OCR) og handlesna id 58 |
| Bílabúð Benna, Fiskislóð 41 | 1612 | id 61, 17.11.2026 (áður id 36, 21.10) | 30 atriði óbreytt (10 HSL + 20 ÚT), staðfest með sjálfstæðum endurlestri. Bætt við: brunavarnatexti úr byggingarlýsingu Brunahönnunar slf (mál 22-056, samþ. 28.11.2023) í 10 köflum, heimildir 2 → 5. **Slöngur: byggingarlýsingin nefnir þær („í dekkjalager skv. teikningu") en EKKERT BRSL-tákn er í textalaginu** — í athugasemd, ekki í listanum (vista krefst hnita) |
| Nesdekk, Dalshraun 10 | 1853 | id 62, 17.11.2026 (áður id 48, 29.10) | 19 atriði: 5 SL + 7 ÚT + 6 NL + 1 stjórnstöð (var 12). ÚT 6 → 7 og sex NL-merki bættust við af vandaðri lestri, ekki af öðru blaði. **Blöðin á Teikningu eru ENDURTEIKNUÐ** (sjá gildrur hér að ofan). Samantektin segir „útgangar 13" því greiningin á ekkert svið fyrir neyðarlýsingu — sundurliðunin er á hverju atriði |
| Sunnukriki 3 (Mosfellsbær) | — | ekki vistuð (ekkert félag) | Hóptíma stúdíó 2026: 2 SLT, 6 RS, 3 ÚT; brunakerfi 1. h. 7 + 24 R; gögnin í `../scripts/bunadargreining/sunnukriki-3/greining_sunnukriki.json` |

## 3D-mynd af greiningu (21.10.2026, Skútuvogur 4 — Agnar: „settu búnaðargreininguna inn á svona" = Blender-myndin með gráu steypugólfi)

Tvær leiðir, báðar í `scripts/bunadargreining/skutuvogur-4/`:

1. **Blender (mælt með):** `sena_greining.py <hæð> [flokkar sem eru síaðir burt, t.d. r,ut] [úttak.json]` tekur VISTAÐA Blender-senu hæðarinnar (veggir, hurðir, gler úr `automation_triggers` workflow
   `blender`, `gogn`; Skútuvogur: trigger 67, raunsætt útlit) og skiptir tækjunum út fyrir atriði greiningarinnar (`taeki`: gerd/stimpill — slökkvitæki `lettvatn`, slanga `slanga`, ÚT `ut`, reykskynjari,
   handboði = `bjalla`, stjórnstöð = `rafmagn`; hnit: rammahnit borðsins → metrar með `vinnumynd.S`/`kort` senunnar; festing á vegg + hlið snýr að opnara rými). Blender (`node luna-bridge/blender-mynd.js --skra
   sena.json --samples 64 --ut mappa`, ~3 mín/mynd, `prof_myndir:["vinnuskjal"]` fyrir toppmyndina) gefur „Vinnuskjal" með táknum; `samsetja.py` setur haus + skýringu (sömu tákn) utan um.
   **Fyrst þarf blöð greiningarinnar á SAMA ramma:** blað frá öðrum aðila (Voltorka 2020) var skráð á 2025-blaðið með FFT-krosssamsvörun á línumyndum (`skra.py`, kvarði + hliðrun) — veggir
   féllu saman; hnit skynjara eru samt aðeins nálgun.
2. **Vistaða 3D-vinnumyndin (án tækja)** + prik með táknum: `teikna3d.py` varpar atriðum með sömu `varpa()` og 445 (rammahnit → heimur → `cam` → mynd). Gólfið er flatt grátt og plan-línur skína í gegn
   (reynt að hreinsa það í 2D með inmálun og steypuáferð — náði ekki Blender-gæðum; Blender-leiðin er rétta svarið).

**Lagaskipti í appinu:** stóra sýnin á blaði greiningarinnar (474 `stortBlad`) hefur nú lag — Búnaðargreining · Raunveruleg tæki (merki hæðarinnar á Teikningu) · Bæði — og síu á hverja gerð (slökkvitæki,
slöngur, ÚT, reykskynjarar, handboðar, hitaskynjarar, stjórnstöð). Raunveruleg tæki eru varpað á blað greiningarinnar með hnitum sem bæði kerfin eiga (x,y ↔ bx,by); listinn merkir hvert tæki ✓ við
hönnunarstað eða ⚠ víkur frá hönnunarstað (næst S#, mörk 4 % af breidd skurðar).

**Eitt hnitakerfi (21.10.2026, Agnar: „ekkert er syncað saman, flókið að hoppa á milli glugga og forrita"):** veggir (Teikning/vinnumynd), greining og raunveruleg tæki deila RAMMA TEIKNINGAR (rammadílar blaðsins sem
borðið notar). Blað greiningarinnar sem er ekki sama blað og borðið ber `teikningar[].varpa = {fx:{k,c}, fy:{k,c}}` (borð = k·blað + c; `skra.py`/`varpa_vista.cjs` — FFT-krosssamsvörun á línumyndum, svo aðhvarf á
atriðum sem eiga bæði hnitin). Þrír notendur: (1) stóra sýnin á blaði greiningarinnar (474): Teikning | 3D (vistaða 3D-vinnumyndin + prik) og lag Búnaðargreining · Raunveruleg tæki · Bæði;
(2) **Teikning sjálf (445, vinnumynd): lag „Búnaðargreining"** — hönnunarstaðir sem strikaðir hringir undir tækjunum meðan þau eru sett, tæki sem er komið á staðinn dofnar og fær ✓, sía á gerð (kveikt/slökkt og
sía í Vidmot `teikning.greining`, eins á öllum vélum); (3) Blender-myndin (`sena_greining.py`). **Næsta skref í verkhringrásinni:** skrá `varpa` sjálfkrafa í `bgr_verk.cjs vista` (nú handvirkt fyrir Skútuvog 4).

**Ljósmyndir af tækjum (21.10.2026, Agnar: „merkin og skiltin eru svo lík að erfitt að spotta strax"):** `img/taeki/*.png` (12 gegnsæjar myndir: slökkvitæki rauða án texta, L / ABF / Duft / ABC / CO₂, slöngukefli rautt og svart,
reykskynjari, hitaskynjari, bjalla, segulloki). Notkun: (1) Teikning (445) teiknar ÓTENGD tæki úr greiningu sem myndir (rauða slökkvitækið, rauða keflið, skynjarar); (2) Blender: `sena.taekjamyndir = true` →
`luna-bridge/blender/raunsaett.py` leggur myndirnar á vinnuskjalið í stað tákna (`takn/ljosm/`), skilti (ÚT, slöngumerki, rafmagn, handboði) halda táknunum — `sena_greining.py` setur flaggið og velur mynd eftir tegund
(„6 L léttvatn" → L, kolsýra → CO₂, annars rauða án texta).

**3D-mynd úr Turbo (21.10.2026, `bgr_verk.cjs render <id>`):** 3D-mynd (Blender) af hverri hæð með veggjavinnu er valkvætt skref, ekki hluti af venjulegum Turbo (leiðrétt 24.12.2026 eftir `verkhringras.md` skrefi 6: hér stóð „Turbo gerir nú sjálft“): (1) blöð greiningarinnar sem eru ekki mynd borðsins eru skráð á ramma borðsins
(`skra_blad.py`: FFT-krosssamsvörun á línumyndum, grófleit + fínleit, skor < 0,25 = ekki skráð) og vörpunin geymd í `teikningar[].varpa`; (2) `sena_ur_appi.cjs` opnar Teikningu í hausalausum Chromium og kallar á
`blenderSena()` (383) — sama sena og „Blender-mynd" takkinn; (3) `render_sena.py` setur TÆKI GREININGAR í stað tækja Teikningar (hnit: rammi borðsins → metrar: `golf.x + ((u − skurdur.x)/skurdur.w − ½)·golf.w`),
`taekjamyndir` (ljósmyndir) og `--vh` (vegghæð, t.d. 3,9) / `--utan r,hiti,hb,st,ut` (sía burt gerðir úr BÖKUÐU myndinni); (4) beiðni í `automation_triggers` (workflow `blender`, requested_by `bgr-verk`) — Blender-vélin
tekur hana (~3,5 mín á hæð); (5) niðurstaðan fer í `bunadargreining.render[]`: `url` (bökuð með tækjum), `hrein` (án tákna), `varpa` (P·V, metrar senunnar → mynd), `kort` (golf/skurður/vegghæð) og `taeki` (ÖLL tæki, líka þau
sem voru síuð úr bökuðu myndinni). Spjaldið sýnir þær undir „3D-mynd af greiningunni". **Síukerfið:** stóra sýnin á blaði greiningarinnar hefur sýnina „Blender" — hrein mynd + tækin teiknuð í vafranum með sömu vörpun
(sprite-myndir úr `img/taeki`), kveikt/slökkt á hverri gerð (forstillingar „Slökkvibúnaður"/„Allt") og lag Búnaðargreining · Raunveruleg tæki · Bæði. Afturkalla beiðni sem hefur fests: `automation_triggers` er aðeins
skrifanlegt með service-lykli (RLS) — `luna-bridge/.env`, aldrei prenta lykilinn.

## Sýnir upprunalega blaðið slökkvitæki? — `teikning_takn` (25.12.2026)

Agnar 25.12.2026: „hvað margar hæðir sýna einhver slökkvitæki/brunaslöngutákn á teikningum" · „Ekki sem við settum heldur bara í
orginal teikningu". Svarið er í töflunni `teikning_takn`, ein röð á hæð: `slokkvitaeki` og `slanga` eru true (tákn séð á hæðinni),
false (blaðið skoðað, ekkert tákn) eða null (ómælt). Merkin sem við setjum á borðið teljast ekki með, og ekki heldur tákn sem stendur
aðeins í skýringum blaðsins. Bláa ljósið vinstra megin á „Teikningar" í prófílnum (534, `taknStada`) les töfluna og kviknar aðeins á
`slokkvitaeki = true`.

**Lesturinn gildir um blaðið sem var lesið** (`image_url`). Skipti hæð um blað slokknar ljósið sjálft. Hæðir sem á eftir að lesa:

```sql
select b.company_id, h->>'nafn' haed from teikning_bord b, jsonb_array_elements(b.haedir) h
left join teikning_takn t on t.company_id = b.company_id and t.haed_id = h->>'id' and t.image_url = h->>'image_url'
where coalesce(h->>'image_url','') <> '' and t.slokkvitaeki is null;
```

**Hvar táknin standa** (26.12.2026, Agnar um bláa ljósið: „Þá hjálpar þetta ekkert. Geturðu sett einhverjar merkingar einhvers staðar"):
dálkurinn `stadir` = `[["sl"|"sg", x, y], …]` í tíuþúsundustu af breidd og hæð HEILA blaðsins (ekki skurðarins). 345 hæðir, 1.094 tákn,
hvert séð á klippu; 42 pör hæðar og tegundar eiga tákn en engan stað og fá þá aðeins textann. Þetta sést á þremur stöðum: texti á mynd
hússins (534 `merkiMynd`), íkon á hæðaflipa og bláir hringir á teikningunni með línunni „Merkt: 2 slöngur · Fela" (567 `TeiknFrumtakn`).
Blátt = á upprunalega blaðinu; rauðu merkin eru okkar. Hringirnir fylgja líka Vinnumyndinni, nema búnaðargreiningin sýni tækin þar þegar,
og fara aldrei í vistaða eða prentaða mynd.

Ný hæð er lesin með augunum eins og í verkaðferðinni hér að ofan (skýringarnar fyrst) og röðin skrifuð með service-aðgangi.

**Taflan fylgir ekki greiningunni sjálfkrafa** (mælt 30.12.2026). Á 47 nýgreindum stöðum þurfti að breyta 69 hæðum af 141 og ljósið vantaði á
18 hæðum. Eftir hverja `vista`: `almennt/takn_ur_greiningu.cjs`. Það skrifar aðeins tegund sem greiningin fann og setur aldrei `false`. Gömlu
staðirnir voru sums staðar táknið í skýringum blaðsins (Smiðjuvegur 5, 2. hæð), ekki tæki á hæðinni.

**Hvað vélin nær — mælt á blöðum sem áttu þekkt tákn, með sniðmátum úr öðrum húsum eingöngu:** texti og form saman fundu slökkvitæki á
42 af 69 síðum og slöngu á 36 af 80. Vélin ein svarar því ekki spurningunni; hún raðar stöðum sem maður eða lota skoðar. Það sem bætti
mestu við var leit INNAN sama húss: táknið klippt af einu blaði og leitað að því á hinum hæðunum. Talan er því „að minnsta kosti".

**Sama tækið, mörg tákn.** Slökkvitæki: `HSL`, `SL`, `SLT`, `slt.`, `sl.t`, `HST`, `HS.`, `SLKV`, `ST` við hlið slöngu, flöskumynd,
fylltur punktur. Slanga: spírall með 20/25/30/40 m, `BS`, `BSL`, `BRSL`, `Br.sl`, `brs.`. **Ekki slökkvitæki:** `S` í hring (stundum
segulloki), `HL`, `HB`, `NL`, `BO`, `st.` (ræsting eða sturta) og upphafsstafir teiknara.

## Í Brunahólfi (20.10.2026)

Viðskiptavinir-síða hubbans (brunaholf.netlify.app) fellir prófílinn og Greininguna inn (flipar „Staðir & teikningar" og „Greining", iframe `https://slokkvitaeki.netlify.app/?bh=1#company/<id>` / `#greining/<heimilisfang>`). **Sama vélin** — Búnaðargreining, Teikning og Greining vista í sömu töflur á STAÐINN (fyrirtaeki á kennitölu greiðandans); "＋ Stofna stað" í hubbanum býr hann til. Greiðandi án staðar → stofna fyrst, svo vista greininguna á hann. Dæmi: Uppspil ehf. (kt 470922-2060) → fyrirtæki 1873, verkstaður Sunnukriki 3 (Mosfellsbær).
