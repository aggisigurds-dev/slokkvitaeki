# Flatarmál af teikningum

## Skráðir fermetrar á einni mínútu (Reykjavík)

`node .claude/skills/arnold/scripts/fermetrar/fermetrar.mjs "<gata í nefnifalli>" <númer>` les opin gögn Borgarvefsjár og sýnir hvern eignarhluta: m², m³, notkun og byggingarár.

1. Tölurnar eru **brúttó og loft eignarhlutans eru talin með.** Gólfið eitt og sér stendur í skráningartöflunni á teikningunni (dálkur „Botnflötur“).
2. **Hvaða hluti er hvað?** Notkunin („Iðnaður“, „Verslun“) er vísbending, ekki sönnun. Opnaðu nýjustu samþykktu grunnmynd 1. hæðar (`finna-teikningar.md`, svæðið `stor` er nógu skýrt) og finndu rýmið þar.
3. Segðu báðar tölurnar: „461 m² á gólfi, 655 m² með loftunum“.
4. Berðu eigin rúmfræði við skráða tölu. Skeiki meira en 2 % er annað hvort rangt lesið eða annað afmarkað.

Gildra: `curl` í Git Bash skemmir íslenska stafi í breytum og svarið verður tómt án villu. Notaðu tólið eða `fetch` í Node.

## Mælireglur flatarmáls (fyrir úttektir og skýrslur)

- **Opinberar skráðar stærðir eru ytra mál** (brúttó, með útveggjum).
- **Nýtanlegt flatarmál er innanmál rýma**; stigar milli hæða og rými með
  **lofthæð undir 1.800 mm** teljast EKKI með (skiptir máli undir skáþaki
  og í kjöllurum).
- Veggþykktir má sirka af málkeðjum teikninga (litlu tölurnar 12/20/25 = cm)
  eða með mismunaaðferð: ytra mál á línu − summa innanmála = veggir samtals.
  Dæmigert 1939-steinhús: útveggir 25 cm (kjallari 30), burðarinnveggir 20,
  léttveggir 10–12.
- Nettó/brúttó-hlutfall íbúðarhæðar er jafnan 85–90%; víki skráð stærð langt
  frá endurreiknuðu ytra máli er eignin líklega vanskráð hjá HMS — bentu á það
  í skýrslu (hefur áhrif á brunabótamat og fasteignamat).
