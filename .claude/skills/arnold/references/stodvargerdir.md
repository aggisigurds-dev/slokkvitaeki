# Stöðvargerðir brunaviðvörunarkerfa í þjónustu — hvað er raunverulega í notkun

Agnar (21.12.2026): „getið þið reynt að finna út fleirri leiðbeiningar á kerfin sem er verið
að notast við í brunakerfisþjónustunni til að setja í þjónustubók" — kveikjan var tvær alvöru
pappírsþjónustubækur sem hann sendi (ljósmyndir): **Junior frá Global Fire** (Fiskislóð 41,
Bílabúð Benna) og ein merkt **Nortek** (Hlíðasmári 19). Þessi skrá heldur utan um hvað er
STAÐFEST í notkun og hvað vantar enn — svo næsta lota viti hvar hún stendur án þess að
endurtaka leitina.

## Staðfest úr raungögnum (21.12.2026)

Spurn á `brunakerfi_skyrslur.data->'stod'->>'tegund'` (23 skýrslur sem hafa reitinn útfylltan —
lítið úrtak, en ekta, ekki ágiskun):

| Stöðvargerð (eins og skráð) | Fjöldi | Líkleg fjölskylda |
|---|---|---|
| `junior` | 2 | Global Fire Junior |
| `junior zeos` | 1 | Global Fire Junior Zeos |
| `juno` | 1 | Global Fire Juno (NET) |
| `g-one` | 1 | Global Fire G-One |
| `siemens` | 1 | Siemens (Sinteso/Cerberus — nákvæm gerð ekki skráð) |
| `notifier` | 1 | Notifier (nákvæm gerð/panel-fjölskylda ekki skráð — ID2000/ID3000/AM2000 o.fl. eru mjög ólík) |
| `anx/xp95` | 1 | Apollo XP95-slaufa (greiningarbúnaður, ekki stöðvarmerki sjálft — gæti verið undir Esser/Siemens/öðru stjórnkerfi) |
| `þjófavarnarkerfi`, `þráðlaust` | 2 | ekki brunastöðvar — sleppt |

**Ályktun:** Global Fire-fjölskyldan (Junior/Junior Zeos/Juno/G-One) er algengasta merkið í
þessu litla úrtaki, með Siemens og Notifier einnig í notkun. Úrtakið er lítið (23 af mun fleiri
virkum kerfum) því reiturinn er valfrjáls í eldri skýrslum — ekki draga ályktun um hlutföll,
aðeins um HVAÐA merki eru raunverulega til staðar.

## Staðfestar notkunarleiðbeiningar (til í `thjonustubok_leidbeiningar`, Supabase)

- **„Junior – Global Fire"** — orðrétt afritað af ljósmynd Agnars (21.12.2026) af alvöru bók á
  Fiskislóð 41: virkja hnappa (Enter + ör upp 5x + Enter, ESC til að sjá skilaboð), viðbrögð við
  eldástandi (5 skref, endar á „hringið í neyðarsímanúmer 112"), viðbrögð við bilunarástandi
  (5 skref). Heimild: ljósmynd af raunverulegri þjónustubók, ekki handbók framleiðanda.

## EKKI staðfest enn — ekki skáldað, viljandi autt

Vefleit (21.12.2026, firecrawl/WebSearch) að opinberum notkunarleiðbeiningum fyrir Notifier og
Siemens skilaði ENGU nothæfu: hvorki Notifier né Siemens eiga EINA „notkunarleiðbeiningu" — hvor
framleiðandi á tugi ólíkra stöðvarfjölskyldna (t.d. Notifier ID2000 vs ID3000 vs AM2000 eru
gjörólíkar í notkun) og nákvæm gerð er EKKI skráð í gögnunum okkar, bara merkið. Að prenta eina
„Notifier-leiðbeiningu" í lögbundið öryggisskjal væri ágiskun sem gæti verið hættulega röng fyrir
rangt tæki — þess vegna er `thjonustubok_leidbeiningar` TÓM fyrir Notifier/Siemens/Nortek, með
vilja, ekki af gleymsku.

**Það sem myndi raunverulega leysa þetta:** sömu tegund heimildar og Junior-dæmið — ljósmynd eða
skönnun af alvöru upplýsingasíðu/leiðbeiningaspjaldi sem HANGIR VIÐ HVERJA STÖÐ á staðnum (eins
og Nortek-bókin frá Hlíðasmára 19 sem Agnar sendi — hún sjálf er líka ófullgerð heimild, því hún
sýnir bara loggskrána, ekki stjórnborðs-leiðbeiningarnar). Þjónustumaður sem er hjá kúnna með
Notifier/Siemens/Nortek-stöð getur myndað spjaldið við stöðina (framleiðendur prenta oft stutt
AÐGERÐASPJALD beint á eða við hurð stöðvarinnar) og sent — þá er hægt að afrita orðrétt, með
heimild = „ljósmynd af spjaldi við stöð hjá <kúnna>, <dags>", nákvæmlega eins og Junior-færslan.

## Hvar þetta er notað

- Gagnalíkan: `sql/2026-12-21_thjonustubok.sql` (`thjonustubok`, `thjonustubok_faerslur`,
  `thjonustubok_leidbeiningar`).
- Virkni: `js/patches/584-thjonustubok.js` — `Notkunarleiðbeining stöðvar` flettir upp í
  `thjonustubok_leidbeiningar` eftir „Model heiti" fyrstu stöðvarinnar sem skráð er á
  kerfisupplýsingum fyrirtækisins; finnist ekkert sýnir hún autt eyðublað til að bæta við, aldrei
  skáldaðan texta.
- Þrjár kerfistegundir (kóðar úr `v_thjonusta_stada.kerfi`): `brunavidvorunarkerfi` (Brunakerfi),
  `slokkvikerfi_eldhus` (Slökkvikerfi — eldhúsháfakæfikerfi), `vatnsudakerfi` (Úðakerfi —
  sprinkler). ATH ópnað mál: Agnar kallaði sprinkler-skjalið sjálft „Slökkvikerfi" í viðmiðunar-
  PDF-um sínum, sem stangast á við þessa rótgrónu taxonomíu — óstaðfest hvort UI-heitið þarf að
  breytast (sjá commit `66b0fdc1`).

## Næsta skref, ekki gert sjálfkrafa

Senda Agnari stutta beiðni um ljósmyndir af aðgerðaspjöldum þeirra Notifier/Siemens/Nortek-stöðva
sem þjónustumenn eru nú þegar hjá, sömu leið og Junior-myndirnar bárust — EKKI spyrja hann núna
nema hann sjálfur biðji um framhald, þar sem þetta krefst hans eigin ljósmynda/vettvangsvinnu,
ekki eitthvað lota getur sótt sjálf.
