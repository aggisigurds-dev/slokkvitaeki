# Raunsæ mynd af húsnæði með innréttingu (Blender)

Agnar 25.12.2026: „realistic rendering af dekkjaverkstæðinu, með raunverulegri veggjum, bílum, bílalyftum og dekkjavélum og afgreiðslu“ og svo „fletta upp á ja.is eða google maps, hvernig húsið lítur út núna, og samræma aðeins við það“.

Notaðu þetta þegar hús hefur þegar verið greint í „Hús og breytingar“ (`hus-og-breytingar.md`) og á að sýna viðskiptavini hvernig það gæti litið út. Rúmfræðin kemur beint úr þeirri greiningu, svo málin á myndinni eru þau sömu og á teikningunni.

**Byrjaðu á `mynd-i-turbopaint.md`.** Síðan 26.12.2026 raðar TurboPaint sjálft upp verkstæði og sýnir raunsæja mynd, og `sena.mjs` + `sena.py` teikna sama borð í ljósmyndagæðum án handavinnu. Þetta skjal á við þegar þarf meira: ákveðna bíla, glugga á réttum stað, merki fyrirtækis, merkingar á myndina eða nákvæma eftirmynd hússins.

**Íbúð eða herbergi að innan:** skill `innretta-3d` í kjarna. Þar er líka taflan yfir þau forrit sem voru skoðuð 02.01.2027 (`references/forrit-skodud.md`).

## Af hverju Blender

Mælt 25.12.2026 á heimatölvunni (Intel HD 630, ekkert sérstakt skjákort, 16 GB):

| Leið | Niðurstaða |
|---|---|
| **Blender 5.2 + Cycles á örgjörva** | Keyrt og notað. Ókeypis, tekur okkar mál beint, ~1 mín drög, 10–30 mín lokamynd |
| Slóðarakning í vafra (three-gpu-pathtracer) | Útilokað án keyrslu: þarf öflugt skjákort |
| ComfyUI / gervigreind ofan á mynd | Útilokað án keyrslu: engin líkön uppsett og ekkert skjákort. Færir líka til veggi og hurðir, svo málin halda ekki |
| Tilbúnir vefteiknarar fyrir verkstæði | Skoðaðir á vef, ekki keyrðir: taka ekki okkar rúmfræði, húsið yrði teiknað aftur í höndunum |

## Hvar hlutirnir eru

- Safnið er í `C:\projects\3d-safn` (ekki repó): `bokasafn/safn.blend`, `README.md` með leyfum og höfundum, `verk/<verk>/` með húsi og myndum.
- Forritin eru afrituð í `../scripts/raunsaeismynd/`. Vanti safnið á annarri tölvu: `saekja.py` sækir hlutina, `bua_til_safn.py` byggir það.
- Breytir þú forriti í safninu: afritaðu það líka hingað, svo hin tölvan fái sömu útgáfu.
- `bilar_eigin.py` smíðar okkar eigin bíla (fólksbíll, jeppi, breyttur jeppi, sendibíll) án merkis framleiðanda. Notaðu þá þegar myndin birtist opinberlega: þá þarf engan höfund að nefna.
- `vef/` og `hagaeda/` eru sömu hlutir fyrir vefinn og fyrir `sena.py`, sjá `mynd-i-turbopaint.md`.
- **Hús viðskiptavinar, myndir og merki fara aldrei í opinbert repó.**

## Þrepin

1. **Rúmfræðin.** Skrifaðu hluti hússins úr `husid.cjs` greiningarinnar í `verk/<verk>/hus.json` (metrar: x vestur→austur, y suður→norður, z hæð).
2. **Skoðaðu húsið eins og það er** á ja.is (360) og Google Street View, beint framan á hvert bil. Skráðu: klæðningu og stefnu hennar, súlur, þakrönd, sökkul, hurðalit, gluggaeiningar við hurðir, skilti. Berðu fjölda og stað hurða við teikninguna; stemmi það ekki er annað hvort rangt lesið. Hafnaðu óþarfa vafrakökum og nefndu dagsetningu myndanna í svarinu.
3. **Skoðaðu fyrirtækið.** Vefur þess sýnir merki og hvaða tækjum það er vant. Athugaðu að myndirnar geta verið af eldra húsnæði.
4. **Innréttingin** fer í `innrett.json`: `hlutir` (nafn úr safninu, x, y, z, snúningur), `mott` (afgreiðsla), `skilti`, `gluggar`, `graar` (gráar hurðir), `opnar`, `linur`, `stigar`, `handrid`, `myndir` (myndavélar).
5. **Mátaðu áður en þú teiknar:** lyfta með bíl kemst undir bita; engar lyftur undir millilofti; brunahurðir og gönguleiðir auðar; innréttingin lokar ekki eina ganginum inn í annan hluta rýmisins.
6. **Drög fyrst:** `--br 1000 --sm 10` (um 30 sek. á yfirlitsmynd). Opnaðu hverja mynd og skoðaðu. Eftir hverja breytingu þarf að teikna aftur ALLAR myndir sem hún snertir, ekki bara þá sem þú varst að laga.
7. **Sendu drögin strax**, svo Agnar geti stýrt áður en lokamyndirnar taka tölvuna.
8. **Lokamyndir** í bakgrunni, ein í einu: `--br 1920 --sm 56` úti, `--br 1600 --sm 48` inni. Tvær samtímis fylla minnið. Komi ábending á meðan: stöðvaðu þær, breyttu og byrjaðu aftur á drögum.
9. **Merkingar** með `merkja.py` (hnit koma úr `merki` í `innrett.json`), helst á yfirlitsmyndina.
10. **Svarið:** hvað er mælt og hvað er til skýringar. Vélar, bílar, litir og skilti eru tillaga, ekki búnaður sem á að kaupa.

## Innrétting verkstæðis: það sem reyndist best

Agnar 25.12.2026 um þessa aðferð: „þetta hefur aldrei nokkurntímann gengið svona vel“. Hann stýrði eftir drögum í lágri upplausn, svo hver ábending varð að nýrri mynd á nokkrum mínútum.

- **Skoðaðu gamla staðinn fyrst.** Grunnmynd eldra húsnæðisins sýnir hvernig fyrirtækið vinnur í raun: hvar kaffistofan er, hve margar hurðir, hvar rekkarnir standa. Raðaðu nýja staðnum eins þar sem það gengur, líka númerum hurða.
- **Hjólastilling út í enda.** Hún þarf langt og ótruflað stæði (brautir 5,5 m, rampar og myndavélar bæði við bílinn og framan við hann, alls um 9 m í líkaninu; staðfestu málin hjá seljanda) og bíllinn stendur þar lengi.
- **Lager og rekkar við hinn endann,** næst vöruhurðinni.
- **Kaffistofa sem sér hurðirnar** (Agnar: „ca 6 fm, sem þeir sjá samt ef einhver bíll kemur inn“): við framhliðina, milli síðustu hurðar og inngangs viðskiptavina. Gluggi út á plan, hálfveggur með gleri í átt að hurðunum og borðplata með stólum við glerið. Meðfram framhliðinni er autt belti milli hurða og lyfta, svo sjónlínan helst þótt bílar séu á öllum lyftum. Undir millilofti eða við bakvegg skyggja lyfturnar á.
- **Sannreyndu sjónlínu með myndavél,** ekki með orðum: settu `fra` í augnhæð í stólnum og teiknaðu.
- Reglur um húsnæði vinnustaða nr. 581/1995 gilda um kaffistofur. Texti þeirra fannst ekki á vefnum 25.12.2026 (reglugerd.is svarar 404), svo nefndu ekki lágmarksstærð nema þú hafir lesið hana.

- **Afgreiðsla að götunni** (`mott` með `framan: true`): framhliðin er útveggur hússins, glerveggur að verkstæðinu og starfsmannadyr
  aftast. `hlid_fra` er y-gildið þar sem kaffistofan við hliðina endar, svo tveir glerveggir lendi ekki saman.

- **Afgreiðsla með merkisvegg** (`mott` með `utlit: "V1"`): rauður veggur með merki, vörusýning, hvítt borð með ljósri eik, rauðir sófar,
  glerveggur og glerhurð að verkstæðinu og dekk til sýnis í glugganum. Myndavélar sem reyndust vel: frá innganginum að borðinu, úr
  borðinu út um glervegginn, og að sófahorninu.

### Reitir í `innrett.json` fyrir þetta

| Reitur | Hvað |
|---|---|
| `skilti_texti` + `skilti` | Upphleyptir rauðir stafir í tveimur jafnbreiðum línum. Vanti `skilti_texti` er notuð myndin `skilti.png` |
| `veggtexti` | `[texti, x, z, hæð]` á framhlið: hurðanúmer, AFGREIÐSLA, LAGER |
| `sleppa_hurdum` | miðja x á hurðum úr `hus.json` sem á ekki að teikna, svo greiningin sjálf haldist óbreytt |
| `gluggar` með `inn: true` | glerinngangur viðskiptavina, sést líka á yfirlitsmyndinni |
| `gluggar` með `sylla: 1.0` | gluggi með syllu í vegg |
| `["hjolastilling", x, y, "bíll"]` | brautir, fjórar súlur, rampar, myndavélabiti og skápur með skjá |
| `["kaffistofa", x0, y0, x1, y1]` | gler til beggja hliða, dyr og vaskur að norðan |
| `kassar` | `[efni, x0, y0, z0, x1, y1, z1]`: salerni, plata undir 2. hæð. Stjarna aftan við efnið = ekki á yfirlitsmynd |
| `loftljos` | `[x, y, z]`: ljós undir plötu 2. hæðar |
| `ledurstolar` | fjöldi svartra leðurstóla í afgreiðslu |
| `raudrond` | rauð rönd neðst á framhlið og svartir karmar í inngangi |
| `["kaffistofa_speglud", x0, y0, x1, y1]` | kaffistofa vestan við hurðirnar, setið snýr í austur |
| `gluggar` með `inn: true` og `dyr` breiðari en 1,4 m | tvöföld glerhurð |
| `thakopY` í `myndir` | hve langt inn þakið er opnað á yfirlitsmynd |

## Gildrur

- `himinsnua` snýr himninum og þar með sólinni. Lendi framhliðin í skugga: bættu 180 við.
- Tveir fletir á sama stað gefa svarta bletti. Láttu brunavegg vera 25 cm og hurð standa 2 cm út fyrir. Sama gildir um gluggakarma: stafir 4 mm dýpri en þverstykkin.
- **Gler nálægt næsta brunahólfi:** sé op hjá nágranna handan við brunavegginn, haltu glerframhliðinni 1,2 m frá því, mælt á milli brúna. Talan er úr dæmi HMS um íbúðarhús, svo brunahönnuður staðfestir. Athugaðu þetta áður en framhliðin er teiknuð og segðu frá því í svarinu; op í útvegg næst veggnum eru í 6. þrepi í `hus-og-breytingar.md`.
- Merki af vef fyrirtækis er oft lítið og gallað. `skilti.py` stækkar það með skarpri brún; undirlínuna þarf stundum að skrifa aftur.
- Bílar úr Objaverse geta verið með lausa hluti eða brotið lakk. Skoðaðu hvern bíl á yfirlitsblaði (`yfirlit.py`) áður en hann fer í safnið.
- CC BY-hlutir (bílarnir) krefjast þess að höfundur sé nefndur þar sem myndin birtist opinberlega. Listinn er í `README.md` safnsins.
- Útlit framhliðar (rauðar súlur, bárujárn, hvít þakrönd) er fast í `teikna.py` eftir fyrsta húsinu. Breyttu því þar fyrir annað hús.
