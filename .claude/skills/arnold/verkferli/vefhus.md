# Gagnvirkt raunmyndahús fyrir vef (Blender → myndarammar → vafri)

Agnar 31.12.2026: „Kant þú að gera kanski flottari realistic útgáfu af þessu, til að hafa á forsíðunni á brunahólf.is … bara svona til að sýna hvað við getum gert“.

Notaðu þetta þegar sýna á búnað eða þjónustu í húsi sem hægt er að snúa og ýta á, og myndin á að vera ljósmyndaleg. Húsið er tilbúið dæmi, ekki raunverulegt hús. Mynd af raunverulegu húsi: `raunsaeismynd.md`.

## Hugmyndin

Vafrinn teiknar ekkert í þrívídd. Blender teiknar húsið frá 21 sjónarhorni og vafrinn skiptir um mynd þegar dregið er. Þess vegna er myndin jafn góð í síma og í tölvu, og ekkert skjákort þarf.

| Hluti | Hvar |
|---|---|
| Skriftur | `scripts/vefhus/` hjá Arnold. Þær keyra **ekki** þaðan: afritaðu þær í `C:/projects/3d-safn/verk/<verk>/`, því þær sækja hluti og áferðir tveimur möppum ofar (`hagaeda/`, `horrd/`, `polyhaven/`). Breytingar fara til baka í skillinn á eftir |
| Vinnumappa með myndum og römmum | `C:/projects/3d-safn/verk/brunaholf-vefhus/` á heimatölvunni (ekki repó) |
| Vefhlutinn | `brunaholf/vefur/v3-skrar/hus/raun.js`, `raun.css`, `raun/`. Lýsing í `brunaholf/vefur/README.md`, „Húsið í þrívídd“. Húsið er sjálfgefið á forsíðunni síðan 2.1.2027. `?hus=gamla` sýnir eldra húsið (`hus.js`), sem er líka varaleiðin ef hitt næst ekki, svo því má ekki eyða |

`merki.py` teiknar skilti og skjái · `verkfaeri.py` er smíðatólið (kassi `K`, rennt form `R`, rör `ROR`, mynd `MYND`, ljós `LJOS`, hlutur úr safninu `HLUT`) · `bunadur.py` er brunavarnabúnaðurinn (slökkvitæki, kefli, úðahaus, handboði, skynjari, útljós, stigleiðsla, eldvarnarhurð) · `hus.py` er húsið sjálft · `teikna.py` er myndavél, himinn og ein mynd · `rodun.py` er röðin og nærmyndirnar · `utflutningur.py` skrifar WebP og merkin · `syna.py` setur bakgrunn undir prufumynd svo hún sjáist rétt · `syrpa.py` setur margar myndir á eitt blað til yfirferðar.

## Þrepin

0. **Skiltin fyrst:** `python merki.py`. Það þarf möppuna `merki/` með `logo.webp` og `reykjavik-kvold.webp` (báðar í `brunaholf/vefur/img/`), möppuna `ut/` og Inter-letrið uppsett á vélinni. Án skiltanna stöðvast smíðin í þrepi 2.
1. **Settu búnaðinn þar sem hann sést.** Myndavélin er hægra megin við miðju og aðeins ofan við. Þá hverfur það sem er aftarlega hægra megin í hverju herbergi og efsti hluti bakveggja. Hafðu lykilbúnað fremst eða vinstra megin. Lagnir sem liggja saman eiga að mynda þrep: fremst lægst, aftast hæst.
2. **Ein prufumynd fyrst** (`bash t.sh p1 --b 800 --s 8`, um 40 sekúndur). Skoðaðu hana og lagaðu áður en nokkuð annað er teiknað.
3. **Merkin eru `pinni(númer, x, y, z)` í `hus.py`** og verða að vísa á hlut sem er smíðaður. `bash r.sh --nal` reiknar hvar þau lenda á hverjum ramma og hvort eitthvað skyggir á. Það tekur 15 sekúndur og teiknar ekkert, svo merki má færa án þess að teikna aftur. Sama skipun segir hvort húsið rúmast í rammanum á öllum hornum.
4. **Nærmyndir í lítilli upplausn** áður en röðin er keyrð (`--verk "naer:1-7" --bn 480 --s 6`). Þar sjást villur sem sjást ekki á heildarmyndinni.
5. **Röðin í bakgrunni, ein skipun í einu** (67 sjónarhorn alls):
   - `bash r.sh --mappa loka --s 18 --verk "allt:16,0-20"` (allt húsið, 21 rammi, upphafsramminn fyrstur)
   - `bash r.sh --mappa loka --s 14 --verk "h0:0-7;h1:0-7;h2:0-7;h3:0-7"` (kjallari og hæðir, 32 rammar)
   - `bash r.sh --mappa loka --s 20 --verk "naer:1-14"` (nærmyndir, 14 rammar)

   Rammar sem eru til eru ekki teiknaðir aftur, svo óhætt er að stöðva og halda áfram. Eyddu römmunum ef húsinu er breytt. `utflutningur.py` varar **ekki** við römmum sem vantar: teldu þá áður en flutt er út.
6. **`python utflutningur.py <mappa>`** skrifar tvær stærðir af WebP og `merki.js`; `<mappa>` er `brunaholf/vefur/v3-skrar/hus/raun`. Hækkaðu `?v=` í `val.js`, `raun.js` og `index.html`.
7. **Sýna Agnari áður en birt er:** `python syning.py <vefur-mappa> <út-mappa>` tekur kaflann beint úr `index.html` og býr til einkasíðu með húsinu einu. Hún fer á claude.ai (`publish_files`) og opnast í síma. Út-mappan verður að vera inni í möppu lotunnar, annars neitar tólið að lesa skrárnar, og myndirnar fara upp í nokkrum skömmtum. PR á brunaholf fær **enga** prufuslóð hjá Netlify nema fyrirsögn commits beri birtingarmerkið („Deploy Preview canceled“), og það merki er aðeins notað þegar á að birta.

## Myrkvunin kostar ekkert aukalega

Hvert ljós er í hópi: `ljos` (rafmagnið), `neyd` (útljós og neyðarljós), `uti` og `himinn`. Þegar ramminn er teiknaður eru hóparnir til hver í sínu lagi, svo `rodun.py` leggur þá saman upp á nýtt án rafmagnsljósanna og vistar sem aðra mynd. Þannig fæst „rafmagnið fer af“ úr sömu teikningu.

## Mælt 2.1.2027 á heimatölvunni (i5-7500, ekkert skjákort)

- Allt húsið, 1400 × 1120 punktar, 18 sýni: 21 rammi tók 80 mínútur, tæpar fjórar mínútur á ramma. Nærmynd, 1200 × 960 og 20 sýni: um 3,5 mínútur. Stök hæð, 1400 × 814 og 14 sýni: um 1,5 mínútur, 32 rammar tóku 53 mínútur. Öll röðin tekur því rúma þrjá tíma. Keyrt á lágum forgangi, því tölvan er líka heimilistölva.
- Allt húsið í WebP: um 120 KB í tölvustærð og 80 KB í símastærð.

## Gildrur

- **Ljós inni í plötu lýsir ekki.** Hæðin í kjallaranum var 3,1 m en ljósin hengd í 3,2 m, og kjallarinn varð svartur. Sama lofthæð á að vera á öllum hæðum.
- **Skoðaðu merkin á myndunum, ekki bara talningunni.** Leggðu punktana úr `merki.js` yfir nokkra ramma. Talningin segir aðeins hvort punkturinn sést, ekki hvort hann er á réttum hlut. Mældu líka minnsta bil milli merkja á ystu hornunum.
- **Nærmynd með gegnsæjum himni** fær svartan flöt ef alfa-rásinni er hent. `utflutningur.py` leggur bakgrunnslit síðunnar undir.
- **Prófaðu saman:** rafmagnið af og nærmynd opin. Vanti þann ramma festist húsið í aðdrætti.
- **`tasklist` hangir undir fullu álagi.** Bíddu eftir skrá (`until [ -f … ]`), ekki eftir ferli.
- **Talan á merkinu lendir á næstu hæð fyrir ofan** ef punkturinn er efst á hlutnum. Settu punktinn á miðjan hlut, og láttu merki á búnaði uppi við loft hanga niður (`UNDIR` í `utflutningur.py`). Undantekning í `raun.js`: reykskynjarinn (11) snýr upp þegar 3. hæð er skoðuð ein, því þá er loftið farið.
- **Hlutir sem standa í sama fleti verða svartir.** `K` minnkar hvern kassa um 0,3–1,5 mm af þeirri ástæðu.
- **Hvítt og skært ljós étur litinn.** Merki með appelsínugulum loga þarf styrk 1,2–1,5, ekki 3.
- **Skilti og skjáir bera aðeins tilbúin gögn.** Aldrei nafn viðskiptavinar eða raunverulegar tölur.
- **Aðeins eigin smíði og CC0** á opinberum vef. Bílarnir úr `hagaeda/` eru eigin smíði. Objaverse-bílar eru CC BY og fara ekki hingað.
- **Merki í síma eru of lítil fyrir fingur** (30 px). `raun.js` velur næsta merki innan 22 px frá snertingunni. Haltu því þegar merkjum er bætt við.
- **Prófaðu á hægu neti, ekki bara á eigin vél.** Merki nýrrar hæðar eiga að bíða eftir myndinni af henni, og hæð eða rafmagn sem næst ekki að fara til baka.
- **Tengdu hnappa fyrst þegar fyrsta myndin er komin.** Annars svara nýja húsið og varahúsið sama smelli.
- Keyrðu eina Blender-teikningu í einu.
