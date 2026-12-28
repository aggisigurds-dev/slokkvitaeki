# Árið 2027 í kerfinu — áætlun (28.12.2026)

Fyrirmæli Agnars 28.12.2026: skoðanir á stigleiðslum og úðakerfum færast í janúar 2027, næsta ár bætist við í árskassana, og
skýrslugerðin má ekki hoppa sjálfkrafa á 2028. Desemberskoðun heldur sínu ári þótt skýrslan sé gerð eftir áramót.

## Þrjú ólík „ár" — aldrei blanda þeim saman

| Ár | Hvað það ræður | Uppspretta |
|---|---|---|
| **Líðandi ár** | talningar, KPI, stöður („Á eftir", „Skoðað 2026"), síur | `Ar.nu()` |
| **Kassaár** | hvaða árskassar sjást | `Ar.kassar()` — NÝTT |
| **Verkár** | á hvaða ár skýrsla, reikningur og næsta skoðun fara | skoðunardagurinn (`SlokkVisitDate`, 129) |

Fram að þessu réð líðandi ár líka kössunum og að hluta skýrslunni. Það er rót alls hér að neðan.

## 1. Kassarnir

`Ar.kassar()` = fjórir kassar sem enda á líðandi ári, nema í desember: þá enda þeir á næsta ári.

| Dagur | Kassar |
|---|---|
| nóvember 2026 | 23 24 25 26 |
| desember 2026 og allt til loka nóvember 2027 | 24 25 26 **27** |
| desember 2027 | 25 26 27 28 |

- **Ekkert breytist á miðnætti á gamlárskvöld.** 2026 stendur, 2028 birtist ekki fyrr en í desember 2027.
- **Áfram fjórir kassar, ekki fimm.** Tugir CSS-reglna telja dálka (`nth-child`: 153, 342, 393, 457 …); fimmti dálkurinn hnikar þeim
  öllum. 2023 víkur úr listunum eins og það hefði gert 1. janúar og stendur áfram á félagasíðunni (199), sem sýnir öll ár.
- **Næsta ár er hlutlaust:** hvorki rautt né gull, ekki talið í neinni tölu, nema skjal sé til á því ári.
- **Talningar, stöður og síur lesa áfram `Ar.nu()`.** Enginn má lesa líðandi ár sem „síðasta kassann" (`AR4[3]`, `YEARS[0]`).

### Staðirnir

| Skrá | Hvað | Breyting |
|---|---|---|
| `js/is-snid.js`, `netlify/functions/_gatt-years.cjs` | reglan sjálf (vafri / þjónn) | nýtt `Ar.kassar()`, sami gluggi í `yearCols()` |
| 187 | árskassar í „Fyrirtæki í þjónustu", `yearInfo` | kassar; líðandi reitur merktur `data-yrnu` |
| 153 | símalisti, prentlisti (les 187) | kassar |
| 157, 219, 317 | sömu perur á öðrum listum | kassar |
| 457 | smáspjöld sýndu „síðasta" kassann | sýna líðandi ár (`data-yrnu`) |
| 175 | rekstrarfélög: dálkar, símaspjöld, borð | kassar; `CUR` = líðandi ár. Aðgerðalisti og CSV óbreytt |
| 199 | félagasíða: árspillur og árskaflar | næsta ár bætist við; „núna" = líðandi ár, ekki efsta árið |
| 185, 272 | „Staða — yfirlit" og eldra brunakerfisyfirlit | kassar; „með úttekt" og „vantar" lesa líðandi ár |
| 111 | viðhengi: árskassar og árval | kassar + næsta ár í valinu |
| 385 (388, 391 …) | kerfalistar | kassar; `ar_nu` áfram líðandi |
| gátt: `portal.js`, `_gatt-years.cjs` | árskassar kúnnans | sami gluggi báðum megin (röðin er bundin sætum) |

Óbreytt viljandi: 2026-lyklar í uppgjöri (`*_2026`, `v_veidin_*`, `v_factcheck_2026`, 175 `y2024–y2026`), Mælaborð (346) og
ai-context. Það eru tölur ársins 2026, ekki kassar.

## 2. Skoðanir sem eiga að byrja 2027

- `v_thjonusta_stada.naesta_skodun` reiknaði fyrstu skoðun staðar án skýrslu alltaf á líðandi ár: „janúar" hefði orðið janúar 2026 og
  „fram yfir tíma", og óhreyfður desember hefði hoppað í desember 2027 á nýársnótt.
- Ný regla, aðeins fyrir önnur kerfi en slökkvitæki: engin skoðun til → fyrsti skoðunarmánuður á eða eftir upphafsdegi þjónustunnar (`fra`).
- Borðin (418, 385, 549, 553, 175) og gáttin bera saman **ár og mánuð**, ekki aðeins mánaðarnúmer.
- Vinnuform úðakerfa (539, 540) telur í ársfjórðungum frá `fra`: `vatnsudakerfi_vinnuform[fid].fyrsta` = fyrsta skoðun á áætlun, svo 4. ársfj. 2026
  verður ekki „liðinn, óskoðaður" 1. janúar. `fra` stendur óbreytt.
- Röð: kóði í loftið → sýnin (`sql/2026-12-28_naesta_skodun_fyrsta_ar.sql`) → gögnin (með afriti). Annars sæi kúnninn „vantar gögn" á meðan.

## 3. Skýrslugerðin

Verkár = skoðunardagurinn, í þessari röð:
1. Valinn framkvæmdarmánuður eða dagsetning (eins og áður; desember valinn í janúar er desember árið á undan).
2. Ekkert valið, en opin úttekt frá fyrra ári → mánuður skýrslunnar (`arsskodun_report_facts`), annars mánuðurinn sem úttektin var
   merkt gerð. Hvorugt til → desember, en aðeins í janúar og febrúar og sé staðurinn ekki kominn á tíma á nýja árinu.
3. Ekkert valið, skoðun síðasta árs er lokið og engin ný úttekt hafin → skýrslan tilheyrir þeirri skoðun (mánuður skýrslunnar). Annars
   yrði til ný skýrsla 2027 við það eitt að opna gamla skýrslu í janúar, staðurinn teldist skoðaður 2027 og tækin fengju 2028.
4. Annars dagurinn í dag. Skoðun eldri en 9 mánaða ræður aldrei (sama mörk og `MAX_MANUDIR`, 129).

Þegar mánuðurinn er sjálfgefinn frá fyrra ári er það sagt: í viðvöruninni (129, 165) og í skilaboði þegar skýrslan opnast (168).
Slökkvikerfisskýrslan (386): ólokin drög fyrra árs halda sínu ári. Úði, stigleiðsla, neyðarlýsing og brunakerfi lesa árið þegar af skoðunardeginum.

„Klára heimsókn" er alltaf ný skoðun: regla 3 á ekki við þar.

## Próf

`test/aramot-2027.test.cjs`: klukka á 28.12.2026, 5.1.2027 og 5.12.2027. Kassar, líðandi ár óbreytt, desemberskoðun opnuð í janúar
(2026, næst des. 2027), janúarskoðun 2027 (næst jan. 2028), stöður borða og gáttar fyrir janúar 2027.
