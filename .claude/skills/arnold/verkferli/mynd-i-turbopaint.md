# Frá teikningu að raunsærri mynd í TurboPaint

Agnar 25.12.2026: „Geturðu reynt að replicatea niðurstöðurnar í live TurboPaint og sett nokkur stig af auto workflow guide, svo það sé mögulega hægt að fá svona myndir af öðrum dekkjaverkstæðum.“

Notaðu þetta **fyrst** þegar sýna á hvernig verkstæði gæti litið út. Húsið er teiknað einu sinni á borð og myndin kemur úr sama borði, svo málin haldast. Blender kemur á eftir, þegar gæðin þurfa að vera ljósmynd.

## Hvaða leið

| Þörf | Leið | Tími |
|---|---|---|
| Sjá strax, snúa húsinu, prófa hurðir og nafn, líka í síma | **Raunsæ mynd í TurboPaint** (þetta skjal) | um mínúta frá auðu borði |
| Ljósmyndagæði af sama borði til að senda viðskiptavini | **`sena.mjs` + `sena.py`** (kafli hér neðar) | drög 25 sek., stór mynd 2–5 mín. |
| Sérsmíðuð uppstilling: ákveðnir bílar, gluggar, merki, merkingar á mynd | `teikna.py` og `innrett.json`, sjá `raunsaeismynd.md` | mest handavinna |

Vertu heiðarlegur um muninn: í vafranum eru ljós, speglun og skuggar einfaldari og bílar og vélar með færri fleti. Blender-myndin er nær ljósmynd.

## Slóðirnar

- Nýtt autt borð með leiðsögninni opinni: `https://kjarni.vercel.app/kjarni/turbopaint?nytt=verkstaedi`
- Borð sem er til: `…/kjarni/turbopaint?bord=<id>&ham=husgerd`
- Raunsæja myndin beint: `…/kjarni/turbopaint?bord=<id>&ham=husgerd&syn=mynd`. Þetta er hlekkurinn sem Agnar fær í símann.

## Leiðsögnin: skrefin átta

Spjaldið „Frá teikningu að mynd“ sýnir næsta skref og takkann fyrir það. Staðan er lesin af borðinu sjálfu og hvergi geymd: sé hurð eytt opnast hurðaskrefið aftur.

| Skref | Hvað þarf | Gættu að |
|---|---|---|
| 1. Teikning eða mál | Grunnmynd á borðið, eða „Byrja án teikningar“ með lengd, dýpt, hæð og hurðafjölda | Án teikningar eru málin ágiskun. Segðu það í svarinu |
| 2. Kvarði | Lína eftir máli sem er þekkt á blaðinu | Mörg borð sem eru til hafa engan kvarða. Þá byrjar þú hér |
| 3. Húsið og hæðirnar | Kassi utan um útveggi, salarhæð við vegg og í mæni, þak og bitar af sniði | Skráð salarhæð er ekki lofthæð |
| 4. Rýmið (má sleppa) | Útlína þess hluta sem verkstæðið fær | Fáðu m² tölu staðfesta. „Hluti B“ er ekki afmörkun |
| 5. Bílahurðir | Hurð þar sem ekið er inn | Hurð fer í bil milli burðarsúlna |
| 6. Innrétting | „Raða upp verkstæði“ | Lestu athugasemdirnar sem birtast |
| 7. Nafn og litur (má sleppa) | Skilti, undirskilti, litur á súlur og kanta, klæðning | Skrifaðu undirskiltið orðrétt eins og það stendur á húsinu eða á mynd sem Agnar hefur samþykkt |
| 8. Raunsæ mynd | Fjögur sjónarhorn: Yfirlit, Framhlið, Inni í sal, Afgreiðsla. „Vista mynd“ | Bíddu þar til „Fínpússa myndina“ hverfur |

## Hvað „Raða upp verkstæði“ gerir

Reglurnar koma úr uppstillingunni sem reyndist best (`raunsaeismynd.md`) og eru í `lib/board/innretting.ts` í kjarna:

1. **Framhliðin** er sú hlið sem hefur flesta metra af innkeyrsluhurðum. Leiðin inn af hverri hurð er alltaf auð.
2. **Afgreiðsla** við framhliðina, helst þar sem gönguhurð er. Hún þarf 3,2 m breiðan vegg án innkeyrsluhurðar. Glerveggurinn snýr að verkstæðinu og felguveggurinn að útvegg.
3. **Hjólastilling út í enda**, fjærst afgreiðslunni, séu hurðirnar þrjár eða fleiri og 9,3 m dýpt inn af þeirri ystu. Tækið sjálft er 4,4 × 8,8 m.
4. **Lyfta við allar hinar hurðirnar**, sú stærsta sem lofthæðin leyfir: bílalyfta þarf 4,1 m, skæralyfta 3,1 m. Séu hurðirnar þrjár eða fleiri fær ein breið hurð (5,6 m eða meira) tvær skæralyftur hlið við hlið. Bílar sem standa þegar á borðinu halda sér og lyftan fer undir þá.
5. **Umfelgunar- og jafnvægisvél** aftan við hverja lyftu.
6. **Kaffistofa við framhliðina** svo hún sjái hurðirnar, helst hinum megin við þær.
7. **Vinnuborð, verkfæraskápur og slökkvitæki.** Fjöldi tækja er 0,065 × m² í 13A tækjum, aldrei færri en tvö. Fyrstu tækin fara að gönguhurðum.
8. **Dekkjarekkar** í það sem eftir er af veggjum og í tvöfaldar raðir í opnu rými. Tvær hæðir þar sem 3,9 m eru frjálsir.

„Raða upp aftur“ endurraðar öllu, svo færðu hluti til í höndunum **á eftir**. Skýringakassar („Afgreiðsla 45 m²“) eru óþarfir á slíku borði: herbergin eru raunverulegir hlutir.

## Gera þetta fyrir nýtt verkstæði

1. Leitaðu í `turbopaint_boards` að borði sem er til fyrir staðinn (aðeins lestur). Teikningin er oft komin þótt kvarðinn vanti.
2. Vanti teikninguna: `finna-teikningar.md`. Skoðaðu húsið líka á ja.is eins og `raunsaeismynd.md` lýsir.
3. Lestu mál, hæðir og brunaveggi eftir `hus-og-breytingar.md`. Eigi aðeins að sýna útlit duga útveggir, hæðir og hurðir.
4. Einfalt hús: farðu leiðsögnina í vafranum. Flóknara hús: verklýsing í metrum og `scripts/hus-og-breytingar/setja-bord.cjs` með `innretta: true` og `utlit`. Þurrkeyrsla fyrst, svo `skrifa`. Hún býr alltaf til **nýtt** borð.
5. Berðu saman `id` og `updated_at` allra borða fyrir og eftir.
   Þurrkeyrslan skilar sjónarhornunum fjórum sem myndum (`syn-*.png`) í möppu verklýsingarinnar. Skoðaðu þær **áður** en þú skrifar.
6. Opnaðu `&syn=mynd` í hreinum vafra með öll skrif stöðvuð og skoðaðu öll fjögur sjónarhornin áður en hlekkurinn fer til Agnars.
7. Teiknaðu í Blender ef myndin á að fara til viðskiptavinar.

Myndir og borð viðskiptavina fara aldrei í repóin. Þau eru opinber.

### Það sem fyrsta húsið utan Skútuvogs kenndi (26.12.2026)

- **Leitaðu að nýjasta samþykkta setti áður en þú notar blaðið sem er á borðinu.** Borðið var með blað frá 2023, en nýtt sett hafði verið
  samþykkt mánuði fyrr: úðaklefinn hafði færst, svalir farið og m² talan breyst. Skjalasafn Reykjavíkur: `?q=<landnúmer>` með hausnum
  `Accept: application/vnd.fotoware.assetlist+json`. PDF-ið sjálft fæst með `fetch-plan?prefer=original`; án þess kemur aðeins forsíðan.
- **Kvarði af vigurblaði er reiknaður, ekki mældur með línu:** 1:100 er 28,35 PDF-punktar á metra. Staðfestu með skráðri lengd og breidd hússins.
- **Leggðu málkeðjuna saman** áður en þú setur hurðirnar. Hún á að skila lengd hússins.
- **Hæð yfir hurðunum ræður lyftunum.** Séu 3,70 m undir 2. hæð koma skæralyftur; bílalyfta þarf 4,1 m. Teiknaðu 2. hæðina með `s.haed`.
- **Uppröðunin sér ekki veggi innan rýmisins,** aðeins útlínu þess. Láttu útlínuna fylgja brunaveggjunum og settu inn allar gönguhurðir í þeim,
  líka þær sem liggja í starfsmannarými, annars lendir kaffistofa eða rekki fyrir þeim.
- **Raunveruleg afgreiðsla og kaffistofa ráða.** `laga` í verklýsingunni setur afgreiðsluna í rétt mál og tekur út kaffistofu sem er þegar annars staðar.
- **Verkfærið reiknar brunakröfur án úðakerfis** og stingur því upp á EI 90. Sé brunahönnun samþykkt með úðakerfi: hafðu `nu` og `verdur` eins
  og settu stutta skýringu á borðið. Aldrei leggja til breytingu á samþykktu húsi út frá þeirri tölu.
- **Nafn og litur:** nafnið orðrétt af samþykktu útliti, liturinn af vef fyrirtækisins. Ekki nota merkið sjálft. Á háum vegg fer nafnið yfir innganginn.
- **Það sem vantar á myndina:** gluggar á 2. hæð og eigin innréttingar fyrirtækisins. Segðu það í svarinu.

## Sama borð í ljósmyndagæðum

```
cd C:/projects/3d-safn/_vinna/<verk>
node ../../blender/sena.mjs <auðkenni borðs> bord.json
blender -b --factory-startup --disable-autoexec -P ../../blender/sena.py -- bord.json framhlid framhlid.jpg --br 960 --sm 8
```

- `sena.mjs` les borðið (skrifar ekkert) og breytir því í lýsingu á kössum, þökum, hlutum og ljósum með **sama kóða og vefurinn**, lesnum af `origin/main` í kjarna. Sé borðið óinnréttað raðar hún upp í minni. `--skilti`, `--undir`, `--litur` og `--klaedning` breyta útliti án þess að snerta borðið.
- `sena.py` teiknar lýsinguna með fullri upplausn safnsins (`hagaeda/`). Sjónarhornin heita `yfirlit`, `framhlid`, `salur` og `afgreidsla`, þau sömu og á vefnum.
- Drög: `--br 960 --sm 8`. Lokamynd: `--br 1600 --sm 32`. Ein í einu og í bakgrunni.
- Vanti `hagaeda/`: afritaðu bílana úr `_vinna/vefhra/` og keyrðu `GAEDI=12 blender … -P vefsafn.py -- hagaeda` (um mínúta).

## Bæta hlut við safnið á vefnum

1. **Aðeins CC0 eða eigin smíði** er regla okkar: kjarna-repóið er opinbert og myndin fer á vef án höfundalista. Bílar af Sketchfab eru CC BY og eiga því ekki heima þar; `bilar_eigin.py` smíðar okkar eigin fjóra án merkis.
2. Skráðu hlutinn í `vefsafn.py` (uppruni, hámark þríhyrninga, sía, færsla) og keyrðu hana. Hún hafnar hlut sem er ekki CC0.
3. `vef/pakka.mjs` þjappar í GLB með WebP og meshopt, `vef/myndir.mjs` gerir áferð og himin, `vef/maela.mjs` sýnir stærð og miðju. Allt safnið er um 4,2 MB; haltu því undir 5 MB.
4. Settu GLB í `public/turbopaint/3d/` og **uppruna og leyfi í `LEYFI.txt`** þar.
5. Skráðu hlutinn í `HLUTIR` í `innretting.ts` (stærð á gólfi og hæð) og í `raunmynd-sena.ts` (hvernig hann er teiknaður). Bættu við prófi.

## Prófa áður en birt er

- `npx tsx --test` á `lib/board/*.test.ts` í kjarna. Innréttingin er prófuð á fjórum almennum húsum: enginn hlutur má rekast á annan, standa út úr rýminu eða fyrir hurð.
- `scripts/raunsaeismynd/prof-ferlid.cjs tolva` og svo `simi`: allt ferlið frá auðu borði að vistaðri mynd, um mínúta hvort. Sama skrifta gengur á vefinn eftir birtingu.
- Horfðu á myndirnar. Prófin sjá ekki krumpuð dekk, súlu fyrir skilti eða bíl hálfan út úr mynd.

## Gildrur sem kostuðu tíma

- **Dekk í einfaldaðri útgáfu krumpast.** Hringform þola illa fækkun þríhyrninga; dekk og rekkar eru því smíðuð í kóða á vefnum (`dekk()` í `raunmynd-vel.ts`).
- **Myndavélin lenti inni í hlut.** `autt()` leitar að auðum stað fyrir „Inni í sal“. Bætir þú við háum hlut: skoðaðu það sjónarhorn aftur.
- **Löng framhlið verður örmjó rönd í síma.** Uppréttur skjár fær `passaMjo`: afgreiðsluna og tvær næstu hurðir.
- **Veggir hölluðu á framhliðinni.** Myndavélin er lárétt og linsan færð lóðrétt (`linsa`) í stað þess að halla henni.
- **Fletir á nákvæmlega sama stað verða svartir í Blender** en sjást ekki í vafranum. `sena.py` minnkar hvern kassa um brot úr millimetra.
- **Gler sem kassi með Fresnel-speglun verður svart í Blender.** Bakflöturinn speglar öllu ljósi. Notaðu Layer Weight.
- **React-villa á heimavélinni** („react-konva requires React 19.3“) kemur af uppsetningu án læsiskrár. Settu upp með `package-lock.json` og breyttu henni ekki.
- **`next build` fellur á Windows** í ArtCraft út af há- og lágstöfum í skráarheiti. Það er ekki þín breyting og gengur á Vercel. Notaðu `next dev` til að prófa.
- **Grænt á Vercel er ekki sönnun.** Keyrðu `prof-ferlid.cjs` á vefinn eftir sameiningu.

## Svarið

- Fyrst hlekkurinn með `&syn=mynd`, svo hvað er mælt og hvað er tillaga.
- Vélar, bílar, litir og skilti eru til skýringar, ekki búnaður sem á að kaupa.
- Burður, brunahólf og ný op eru óstaðfest þar til hönnuður hefur farið yfir þau (`hus-og-breytingar.md`).
