# Teikning-glugginn og TurboPaint: eitt kerfi, tveir ritlar

Staðan 24.12.2026 (kóði lesinn og prófaður saman þann dag). Saga lagfæringa: `../references/turbopaint-stada.md`.

## Hvað er hvar

| | Teikning-glugginn | TurboPaint |
|---|---|---|
| Vefur | slokkvitaeki.netlify.app (patch 375, 383, 433, 474, 564, 566) | kjarni.vercel.app/kjarni/turbopaint; `slokkvitaeki.vercel.app` er sami vefur á öðru léni (`apps/slokkvitaeki/app/kjarni/turbopaint` í kjarni) |
| Innskráning | já, les `fyrirtaeki` og `uttaeki` | engin, spyr appið um brúna |
| Notað í | staðsetja tæki og skilti á staðnum, skoða, prenta | laga veggi, stærðir og skurð, bæta við merkjum, 3D |
| Vistar með | hver færsla vistast sjálf, „Vista" lokar | takkinn **„Vista í úttekt"** |

**Báðir skrifa sömu röð:** `teikning_bord`, ein röð á stað (`company_id`), `haedir[]` með merkjum, veggjum og skurði.

## „Ég breytti í TurboPaint en sé það ekki í appinu"

1. Var ýtt á **„Vista í úttekt"**? Hlutur sem er aðeins á borðinu fer ekki í appið fyrr en þá. „← Slökkvitæki" varar við óvistuðu.
2. „← Slökkvitæki" lokar TurboPaint og appið les röðina aftur. Opinn gluggi í öðru tæki les hana við næstu opnun.
3. Sést breytingin enn ekki: lestu `updated_at` og merkið í `teikning_bord.haedir`. Rétt þar = birtingarvilla í glugganum. Rangt þar = vistunin mistókst.
4. Tákn án samsvörunar í merkjasafni appsins vistast ekki (`merkjasafn.ts` ↔ `DEF_…` listar í 433). Prófið `merkjasafn.test.ts` ber listana saman.

## Hnit og merki

- Hnit eru í **pixlum heila blaðsins** (`frum:{b,h}`), aldrei skurðarins. Appið varpar merkjum ekki sjálft þegar blaði er skipt út. TurboPaint varpar þeim á borðið og til baka.
- Langhlið blaðsins: 6006 px á JPEG Skjalasafns Reykjavíkur, 6000 px á PDF sem glugginn teiknar sjálfur. Lestu `frum`, ekki giska.
- Skráð tæki: `{unitId:<uttaeki.id>, x, y}`. Skilti: `{kind:'sign', sign, unitId:'s:<tegund>:<id>', x, y}`. Nýtt tæki sem er ekki í
  tækjaskrá: `{unitId:'n:<teg>:<id>', x, y, nytt:true, tegund, stada:'bid', audkenni, stadur}`; aðeins þar sem engin tæki eru skráð.
  Tæki er á einni hæð.
- **Skiptu ekki um blað undir merkjum Agnars.** Vanti nýrra blað í greininguna er það sérblað hennar (`bunadargreining.teikningar`).
  Verði að skipta: sama teikning í annarri stærð varpast með `x' = x · b'/b`, `y' = y · h'/h` og nýju `frum`; annað blað þarf kvarða og
  hliðrun úr tveimur þekktum punktum. Teiknaðu merkin ofan á nýja blaðið og horfðu á þau áður en þú vistar.

## Vistun: hvað ver breytingar annarra

- **Appið** skrifar aðeins um `TeiknVistun.skrifa(cid, row)` (375). Það les röðina ferska, ber saman þrennt (síðast séð, hér, á þjóni)
  og heldur breytingum beggja. Sama merki breytt á báðum stöðum: það sem er vistað seinna stendur. Óbreytt teikning skrifar ekkert.
- Net sem dettur út: breytingin bíður í `fp_ov_<cid>` í vafranum og fer við næstu tengingu.
- **TurboPaint** gerir sama þríhliða samanburð í `vistaIUttekt` (`uttekt.ts`, próf í `samruni.test.ts`).
- **Grunnurinn** heldur efstu reitunum (`image_url`, `markers`) jöfnum fyrstu hæð (`trg_teikning_bord_efsta_haed`).

### Skrifta sem breytir `teikning_bord`

1. Taktu afrit af röðinni í skrá utan repós.
2. Lestu röðina með `updated_at`. Breyttu aðeins þeirri hæð og þeim reitum sem verkið snýst um; allt annað fer óbreytt til baka.
3. Skrifaðu með skilyrði, svo breyting Agnars á sama tíma tapist ekki:
   `PATCH teikning_bord?company_id=eq.<cid>&updated_at=eq.<það sem þú last>` með `haedir` og nýju `updated_at`, hausnum `Prefer: return=representation` (án hans kemur ekkert til baka þótt skrifin hafi tekist)
   og þjónustulyklinum úr `luna-bridge/.env`, lesnum við keyrslu.
4. Komu 0 raðir til baka: einhver var á undan. Byrjaðu aftur á skrefi 2.
5. Efstu reitina þarf ekki að skrifa; grunnurinn fyllir þá.
6. Opnaðu staðinn í appinu með skrif stöðvuð (`prof-an-skrifa.md`) og lestu myndina.

## Brúin (566 ↔ `app-bru.ts`)

TurboPaint sem er opnað úr appinu spyr flipann sem opnaði það um nafn, leit, tækjalista og skjal (`postMessage`, aðeins lestur, aðeins
milli vefjanna tveggja). Opnað af bókamerki hefur það engan til að spyrja og segir að tækjalistinn vanti. Þá er svarið: opna úr appinu.
Tengill á TurboPaint má ekki bera `rel=noopener`; notaðu `TurboPaintBru.opna(slod)`.

## Hvar blöðin eru geymd

Agnar 24.12.2026: „Ég vil bara að teikningar séu geymdar á Supabase." Röðin þegar blað er opnað:

1. **Eintakið okkar:** fatan `turbopaint`, mappan `teikn-spegill/<hýsill>/`. Reykjavík á tvö: frumritið (PDF/TIF) og 6006 px JPEG í
   `mynd/`, og merkin eru í pixlum JPEG-sins. Lyklana reiknar `netlify/functions/_teikn-spegill.cjs` (`spegilLykill`, `myndLykill`).
2. **Safn sveitarfélagsins**, aðeins ef eintak vantar. Fallið geymir blaðið um leið, svo hvert blað er sótt einu sinni.
3. **Safnið lokað og ekkert eintak:** glugginn segir það strax. Hafnarfjörður svarar aðeins íslenskri tengingu.

Hausinn `X-Teikn-Leid: spegill` á svari `teikn-mynd` og `teikn-pdf` sannar að blaðið kom frá okkur.
Eftir fjöldainnflutning teikninga (telur án rofa, sækir með `--saekja`, útgangskóði 1 ef eitthvað vantar):

```bash
node tools/teikningar-a-supabase.cjs --saekja
HUB_USER=<kaka> node tools/teikningar-myndir.cjs --vista   # myndin sem glugginn sýnir (hrein PDF) og smámynd hverrar hæðar
```

## Prófa báða endana saman

- App: `node --test test/teikning-*.test.cjs test/teikn-*.test.cjs`.
- TurboPaint: `lib/board/*.test.ts` með `SLOKKVITAEKI_REPO=<slóð á slokkvitaeki>` (ber merkjasöfnin saman).
- Lifandi, án skrifa: opna stað úr appinu, færa eitt merki, „Vista í úttekt" (svarið gripið), „← Slökkvitæki", bera saman hnitin.
- Breyting sem snertir báða vefi: Kjarni fer í loftið á undan appinu.

## Reiknireglurnar í kóða: þar sem tölurnar í `references/bunadur.md` eru útfærðar

Roster-hlutverk Arnolds er „teiknar slökkvitækja-layout á hústeikningar". Verkfærið
er **TurboPaint** í kjarna-repo-inu, `/kjarni/turbopaint`, og tölurnar úr
`references/bunadur.md` eru **þegar keyrðar þar í kóða**. Þær eiga einn stað, ekki tvo:

| Skrá | Hvað hún geymir |
|---|---|
| `lib/board/mvs165.ts` | fastarnir úr 165.BR1 — 25 m/20 m gönguleið, handfang 70–80 cm, lágmark 2 tæki á hæð, 0,065 A-gildi/m², 26 A lágmark, 6 kg duft ef stakt |
| `lib/board/krofur.ts` | þarfagreiningin — gólfflötur × notkunarflokkur → krafa, borin saman við það sem er komið á borðið |
| `lib/board/detect-firewalls.ts` | les EI-30/EI-60 út úr OCR og teiknar eldveggi |
| `lib/board/firewall-rating.ts` | þolir OCR-rugl (`O`→`0`, `|`→`I`), hafnar 90/120 sem eru ekki okkar flokkar |
| `lib/board/symbols.ts` | merkin sjálf — flokkar `eldur · flotti · oryggi · bygging` |

**Reglan: breytist reglugerð, breytist `mvs165.ts` — ekki þessi texti og ekki
viðmótið.** Annars reka þau í sundur og tvær tölur verða til fyrir sömu kröfu.

Fyrirvarinn stendur í `krofur.ts` eins og hér: útreikningurinn er **leiðbeinandi**,
endanlegt samþykki er hjá hönnuði og slökkviliði sveitarfélagsins. Sá texti á að
sjást í viðmótinu, ekki bara í athugasemd.

**Öryggis-helmingurinn** (RLS, lyklar, policies) er ekki hér — hann er í
`oryggi`-agentinum (brunaholf/kjarni). Arnold er röddin á `oryggi`-sviðinu í
Jarvis, en þekkingin býr þar.
