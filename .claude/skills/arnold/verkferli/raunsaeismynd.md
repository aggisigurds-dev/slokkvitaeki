# Raunsæ mynd af húsnæði með innréttingu (Blender)

Agnar 25.12.2026: „realistic rendering af dekkjaverkstæðinu, með raunverulegri veggjum, bílum, bílalyftum og dekkjavélum og afgreiðslu“ og svo „fletta upp á ja.is eða google maps, hvernig húsið lítur út núna, og samræma aðeins við það“.

Notaðu þetta þegar hús hefur þegar verið greint í „Hús og breytingar“ (`hus-og-breytingar.md`) og á að sýna viðskiptavini hvernig það gæti litið út. Rúmfræðin kemur beint úr þeirri greiningu, svo málin á myndinni eru þau sömu og á teikningunni.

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
- **Hús viðskiptavinar, myndir og merki fara aldrei í opinbert repó.**

## Þrepin

1. **Rúmfræðin.** Skrifaðu hluti hússins úr `husid.cjs` greiningarinnar í `verk/<verk>/hus.json` (metrar: x vestur→austur, y suður→norður, z hæð).
2. **Skoðaðu húsið eins og það er** á ja.is (360) og Google Street View, beint framan á hvert bil. Skráðu: klæðningu og stefnu hennar, súlur, þakrönd, sökkul, hurðalit, gluggaeiningar við hurðir, skilti. Berðu fjölda og stað hurða við teikninguna; stemmi það ekki er annað hvort rangt lesið. Hafnaðu óþarfa vafrakökum og nefndu dagsetningu myndanna í svarinu.
3. **Skoðaðu fyrirtækið.** Vefur þess sýnir merki og hvaða tækjum það er vant. Athugaðu að myndirnar geta verið af eldra húsnæði.
4. **Innréttingin** fer í `innrett.json`: `hlutir` (nafn úr safninu, x, y, z, snúningur), `mott` (afgreiðsla), `skilti`, `gluggar`, `graar` (gráar hurðir), `opnar`, `linur`, `stigar`, `handrid`, `myndir` (myndavélar).
5. **Mátaðu áður en þú teiknar:** lyfta með bíl kemst undir bita; engar lyftur undir millilofti; brunahurðir og gönguleiðir auðar; innréttingin lokar ekki eina ganginum inn í annan hluta rýmisins.
6. **Drög fyrst:** `--br 760 --sm 12` (~1 mín). Opnaðu hverja mynd og skoðaðu. Eftir hverja breytingu þarf að teikna aftur ALLAR myndir sem hún snertir, ekki bara þá sem þú varst að laga.
7. **Sendu drögin strax**, svo Agnar geti stýrt áður en lokamyndirnar taka tölvuna.
8. **Lokamyndir** í bakgrunni, ein í einu: `--br 1920 --sm 56`. Tvær samtímis fylla minnið.
9. **Merkingar** með `merkja.py` (hnit koma úr `merki` í `innrett.json`), helst á yfirlitsmyndina.
10. **Svarið:** hvað er mælt og hvað er til skýringar. Vélar, bílar, litir og skilti eru tillaga, ekki búnaður sem á að kaupa.

## Gildrur

- `himinsnua` snýr himninum og þar með sólinni. Lendi framhliðin í skugga: bættu 180 við.
- Tveir fletir á sama stað gefa svarta bletti. Láttu brunavegg vera 25 cm og hurð standa 2 cm út fyrir.
- Merki af vef fyrirtækis er oft lítið og gallað. `skilti.py` stækkar það með skarpri brún; undirlínuna þarf stundum að skrifa aftur.
- Bílar úr Objaverse geta verið með lausa hluti eða brotið lakk. Skoðaðu hvern bíl á yfirlitsblaði (`yfirlit.py`) áður en hann fer í safnið.
- CC BY-hlutir (bílarnir) krefjast þess að höfundur sé nefndur þar sem myndin birtist opinberlega. Listinn er í `README.md` safnsins.
- Útlit framhliðar (rauðar súlur, bárujárn, hvít þakrönd) er fast í `teikna.py` eftir fyrsta húsinu. Breyttu því þar fyrir annað hús.
