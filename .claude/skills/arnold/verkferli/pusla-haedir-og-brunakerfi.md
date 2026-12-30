# Púsla brunakerfisblöðum í heilar hæðir og finna skynjarana

Agnar 28.12.2026: „geturðu kennt Arnold þetta skill að sameina margar teikningar, finna brunakerfin, svo það sé hægt að
endurtaka þetta annarsstaðar“. Fyrst gert á hóteli í miðbæ Reykjavíkur 27.12.2026: 28 blöð urðu að átta heilum hæðum.

**Útkoman:** takkinn „✅ Haka við skynjara á teikningu“ kviknar á staðnum (kort, skoðunarform, Bílstjóri, Teikning-gluggi). Hver hæð er
ein mynd, hvert tæki litaður punktur sem hægt er að haka við, og hökin fara sjálf í skoðunarskýrsluna (593 og 595). Slökkvitækin
af teikningu staðarins birtast á sömu mynd. Nýr staður er **aðeins skrár, enginn kóði**.

| Þú ert með | Notaðu |
|---|---|
| Brunakerfisblöð (smáspenna, mörg á hæð, skönnuð, skökk, ólíkir kvarðar) | **þetta skjal** |
| Aðaluppdrátt sem er klofinn í A/B, úr sama vigur-PDF, fyrir slökkvitækjateikninguna | `../references/sameina-blod.md` |
| Klofin aðaluppdráttsblöð sem eru SKÖNNUÐ | þetta skjal með `kvardar` nálægt 1, ef til er heilt blað af hæðinni til að stilla af á |

## Fyrst: er þess þörf?

Skoðaðu hæðirnar í `teikning_bord` staðarins. Sé hver hæð þar eitt heilt blað er slökkvitækjateikningin í lagi eins og hún er:
**skiptu henni ekki út fyrir púslið**. Aðaluppdrátturinn er oft nýrri, ber merki Agnars og á tilbúnar 3D-myndir. Púslið sækir tækin þaðan
og sýnir hvort tveggja saman. Skilyrðið er að `grunnur` hæðarinnar í hus.json sé **sama blaðið** og er í `teikning_bord` (6006 px): þá
passa hnitin án þess að nokkuð sé stillt af.

## Skrefin

Tólin eru í `scripts/pusla-haedir/`. Vinnumappan er **utan repós**: `C:\projects\_vinnuskjol\pusl\<nafn>-<fid>\`. Kúnnagögn, blaðalistar og
fjöldi tækja fara aldrei í repóið, það er opinbert.

1. **Finndu blöðin.** Reykskynjarar eru á smáspennublöðum (Reykjavík: safn 5004, séruppdrættir), ekki á aðaluppdráttum. Lestu titilreit
   hvers blaðs: hæð, húshluti, blaðnúmer, ár. Séu tvær útgáfur af sama blaði, taktu þá yngri.
2. **Skrifaðu `hus.json`** (sniðið er neðst) með blöðum og grunnblaði hverrar hæðar. `node skrar.cjs <mappa> saekja` sækir allt.
3. **`python pusl.py <mappa> stilla`** leggur hvert blað á grunnblaðið (um 7–10 s á blað). `✓` = 25 bútar eða fleiri sammála og skekkja undir 5 px.
   **`⚠` er alltaf skoðað** í `ut/stillt-NN.jpg` (rautt er grunnurinn, blátt blaðið; eiga að falla saman). Endurtaktu stakt blað með númeri.
4. **`… yfirlit`** gefur hæðina í hnitaneti grunnsins. Veldu `svaedi` hvers blaðs, helst eftir veggjum. Þar sem **ekkert** brunakerfisblað nær yfir
   hluta hússins: settu `fylla` svo aðaluppdrátturinn sjáist þar, og segðu frá gatinu í `athugid`.
5. **`… finna`** leitar að táknum með sniðmátum og skrifar `ut/spjald-<teg>-N.png`. **Skoðaðu hvert einasta spjald.** Grænn kantur er valið við
   sjálfgefin mörk (0,72); annað er leiðrétt í `velja`. `… spjold` teiknar aftur eftir breytingu.
6. **`… pusla`** býr til hæðirnar og `ut/skoda-N.jpg` með hringjum. **Farðu yfir hverja hæð í fullri stærð** og leitaðu að táknum án hrings.
   Skráðu þau í `vantar` með hnitum myndarinnar; `… smella` finnur nákvæman stað og `ut/spjald-smellir.png` sýnir hvort hann er réttur. Svo `pusla` aftur.
7. **`… flisar`** gerir sömu mynd í fullum gæðum úr frumritunum (300 dpi) í bútum sem sækjast aðeins þegar þysjað er inn.
8. **`node skrar.cjs <mappa> hlada-upp`**: myndir fyrst, listinn síðast. Um leið og hann er kominn sést takkinn hjá starfsmönnum.
9. **Prófaðu** í vafra á staðnum: hver hæð, þysjun, síma-breidd. **Hakaðu ekki við neitt á kúnna**, hökin fara í skýrsluna hans. Hak er prófað á „Test
   fyrirtæki“ (1404): sömu skrár undir möppunni 1404, og svo fjarlægðar.

## Það sem beit síðast

- **Auð svæði gefa falska fylgni 1,00.** Tólið útilokar þau; slökktu ekki á því.
- **Fáir bútar = vitlaus staða sem lítur vel út.** Blað með 12 búta af 52 stóð 26 px rangt. Þess vegna eru mörkin 25.
- **Blöð geta verið teiknuð 90° snúin** miðað við aðaluppdráttinn. Allir fjórir snúningar eru prófaðir.
- **Gömul skönn eru undin:** 10–25 px staðbundin skekkja (15–35 cm í húsinu) er eðlileg á blöðum frá 2001–2003. Eltu hana ekki.
- **Leitin nær ekki öllu.** Á fjórum mældum blöðum fann hún 84 af 94 táknum og ekkert rangt, en þar voru sniðmátin af sömu blöðum. Hjá öðrum hönnuði
  má búast við minna. Skáhöll tákn og tákn með striki í gegn týnast helst.
- **Annar hönnuður, önnur tákn:** klipptu sniðmát af einu skýru tákni (`snidmat` í hus.json) og settu `stodlud_snidmat: false` passi þau stöðluðu ekki.
  Hurðarseglar, stöð og smátákn eru handskráð í `vantar`: sniðmát á þau gáfu þúsundir rangra funda.
- **Sum skönn segjast 65.000 raðir há** og frumrit liggja á hlið. Tólið klippir og snýr sjálft.
- **Hnit mega ekki hreyfast eftir að hakað hefur verið.** Lykill haksins er hæð|tegund|x,y. `hlada-upp` neitar ef tákn hreyfðust. Viðbót til hægri eða niður
  (`fylla`) er í lagi; stækkun til vinstri eða upp færir upphafspunktinn og öll hök með.
- **Hækkaðu `utgafa`** í hus.json við hverja nýja upphleðslu: myndirnar eru geymdar í ár í símunum undir sama nafni.
- **Tvær hæðir á sama aðaluppdrætti:** settu `hluti` á hæðina, annars stillist blaðið af á rangri hæð.
- **Grár skannaður aðaluppdráttur við hliðina á hvítu brunakerfisblaði** lítur út eins og tvær teikningar: `"hvitta": true` á hæðina. Hnit haldast.
- **Blöð með eyðu eða „ófullgert“ svæði:** `undirlag` sýnir aðaluppdráttinn þar sem ekkert blað nær yfir, `yfir` þar sem blaðið sýnir aðeins útlínur.
- **Sama útsnið á mörgum hæðum:** stilltu eina hæð vel, settu svo `eins_og` á hin blöðin.
- **Python 3 með `-I` finnur ekki `pymupdf`** sem er sett upp hjá notanda; `python -P` dugar.
- **Hæðaheiti á blaði ráða ekki ein.** Eldra sett getur kallað sömu hæð „kjallara“ og yngra „1. hæð“, og sameiginlegt blað getur sýnt aðeins þak
  hússins sem spurt er um. Berðu útlínur og kóta saman áður en hæð er sögð „ógreind“.
- **Teikningin sýnir hönnun, ekki uppsetningu.** Beri talningunni ekki saman við skýrsluna er það spurning til tæknimannsins, ekki leiðrétting.

## `hus.json`

```json
{
  "fid": 0, "heiti": "Dæmi", "utgafa": 1,
  "athugid": ["5. hæð: engin brunakerfisteikning fannst"],
  "haedir": [
    { "nafn": "1. hæð", "grunnur": "<slóð aðaluppdráttar, …pdf.info — sama blað og í teikning_bord>",
      "svaedi": { "1": [1300, 1200, 2700, 4000], "2": [2700, 1200, 4300, 3000] }, "fylla": [[2700, 3000, 4300, 4000]] },
    { "nafn": "5. hæð", "grunnur": "<slóð>", "skurdur": [800, 150, 4100, 2700], "lysing": "aðaluppdráttur 2015, engin brunakerfisteikning til" }
  ],
  "blod": [
    { "n": 1, "haed": "1. hæð", "hus": "Framhús", "blad": "R-12", "ar": "2013", "slod": "<slóð blaðs>", "hreinsa": [[0, 0.75, 1, 1]] }
  ],
  "snidmat": [{ "teg": "ors", "blad": 1, "x": 1800, "y": 2225, "rx": 24, "ry": 20 }],
  "velja": { "ors": { "lagmark": 0.72, "taka": [12], "hafna": [40] } },
  "vantar": [["hb", "1. hæð", 1234, 2345]],
  "auka": [["seg", 1, 3000, 1500]]
}
```

- `svaedi`, `fylla`, `skurdur`: [x0, y0, x1, y1] í pixlum grunnblaðsins. `hreinsa` og `rammi`: hlutfall af blaðinu, fyrir lykilmynd og titilreit.
- `velja`: númerin eru þau sem standa á spjöldunum. Þau breytast sé `finna` keyrt aftur, svo ljúktu leitinni áður en þú velur.
- `auka`: [teg, blað, x, y] í pixlum blaðsins; fimmta gildið `1` tekur táknið með þótt það standi utan svæðis blaðsins.
- Tegundir (593): `ors` reykskynjari, `hb` handboði, `bj` bjalla, `rl` reykloka, `seg` hurðarsegull, `io` inn/út-eining, `stod` stöð.

Valkvæðir reitir (bætt við 30.12.2026). Allir hnitakassar eru `[x0, y0, x1, y1]`; í `thekja` eru þeir hlutfall af blaðinu (0–1), annars pixlar grunnblaðsins.

| Reitur | Hvar | Gerir |
|---|---|---|
| `hluti` | hæð | aðeins þessi kassi grunnblaðsins er hæðin; hitt er hvítþvegið |
| `hvitta` | hæð | hvítur pappír á gráum skönnuðum grunni |
| `undirlag` | hæð | `true`: aðaluppdrátturinn sést þar sem ekkert brunakerfisblað nær yfir |
| `yfir` | hæð | kassar þar sem aðaluppdrátturinn á að sjást þótt blað nái yfir |
| `thekja` | blað | sá hluti blaðsins sem er í raun teikning |
| `eins_og` | blað | númer blaðs með sama útsnið sem situr þegar rétt |
| `snuningar` | húsið | hvaða snúningar eru prófaðir, t.d. `[0]`, þegar þeir eru þekktir |
