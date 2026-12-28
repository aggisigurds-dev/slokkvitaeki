# Information Architecture: Hrátt innsog — Stólpi, Teya, Payday, banki

Skrifað 21.12.2026. Byggt á raunverulegri könnun kóðans (ekki ágiskun) eftir að tvær
samtímis keyrandi lotur (þessi + "Teya færslur automation") höfðu bætt við virkni í
báðum repóum sama sólarhringinn. Sjá `MEMORY.md`-færsluna fyrir samhengi.

## Niðurstaða fyrst (fyrir þá sem lesa ekki allt)

**Sameinaða "innsogslagið" sem Agnar bað um er þegar til.** Það heitir `_bok-hragogn.js`
(Brunahólf) + `/api/bok-hragogn` og nær núna yfir Stólpi, Teya, Payday-spegil
(`payday_invoices_slokk`) og bankafærslur — allt normaliserað í sömu línuform
(`uppruni`, `telst`/`astaeda`, `pdf_url`, `fylgiskjol`). Agnar sjálfur pantaði það
19.12.2026 (sjá haus `_bok-hragogn.js`): „koma upp töflum með hrátölum, eins og
bankafærslurnar, teya færslurnar, tekju reikningskráningar … samræmt við
rekstrarskýrslu".

Agnar svaraði sjálfur spurningunni um sameiningu vs. dreifingu svona (21.12.2026):
„Það er fínt að hafa alla takkana, þó væri fínt að það væri allt tengt við sama
innsogið." — þ.e. EKKI færa allt í eina síðu, heldur halda núverandi aðgangsstöðum en
tryggja að þeir lesi sömu undirliggjandi töflur/rök. Mælt 21.12.2026: það er þegar
raunin fyrir Stólpa — Hrátt Stólpi (Hreyfingarlisti) og Hrágögn·stolpi (Bókhald) lesa
BÆÐI `stolpi_reikningar` beint; talan stemmir upp á rönd (617 = 605 reikningur + 12
kredit, mælt beint á lifandi API bæði stöðum 21.12.2026). Engin lagfæring þarf þar.

## Site Map

Þrjú aðskilin "innsogs"-aðgengi lifa í DAG, í tveimur öppum, lesandi sömu Supabase-gagnagrunn (`osfdzskyvisifcwyjkuk`):

- **Slökkvitæki-appið** (`slokkvitaeki.netlify.app`)
  - `#hreyfingarlisti` — Hreyfingarlisti
    - Hnappur **„Hrátt Stólpi"** → modal, les `/api/stolpi-hratt?ar=` (beint úr `stolpi_reikningar`, óflokkað, leit+röðun á alla dálka)
    - Teya-posaspjald + „Sækja Teya" (nýtt 20.–21.12.2026, PR #1171) → les/ræsir `/api/teya-pickup` (vefkrókur sem sækir Teya Færsluskýrslu)
  - `#bokhald` (Bókhald, hlutdeild beggja félaga um sama API) — ekki kannað ítarlega hér, en `bok-teya.js` er til
- **Brunahólf-hubburinn** (`brunaholf.netlify.app`)
  - `#bokhald` (Bókhald) — tveir hamir (`ham` breyta í `bokhald-hragogn.js`):
    - **Tekjur** — sömu tölur og Rekstrarskýrslan, brú við Hreyfingarlistann
    - **Hrágögn** — `tafla` rofi: `solur` (Slökkvitæki) eða `reikningar` (Brunahólf) × ár × félag, les `/api/bok-hragogn?tafla=<stolpi|teya|banki|payday|reikningar>&ar=&felag=`
      - Hver röð: `telst` (já/nei í tekjum) + `astaeda`, `pdf_url`, `fylgiskjol` — ALLAR heimildir í sama borði
    - „Sækja Teya færslur" hnappur → ytri Færsluskýrslu-sókn (PR #516)
    - Payday-reikningar Slökkvitækja úr `payday_invoices_slokk`, PDF/fylgiskjöl á hverri röð (PR #517)
  - `fjarmalyfirlit.html` — „Á leiðinni inn" spjald, summar báðra félaga
  - Stjórnstöð → flipi **„Kröfur"** — Stólpa-gloppur 2026 (reikningsnúmeraröð með götum, `553-stjornstod.js`)
  - Kröfu yfirlit → **Teya-banki spjald** (`576-teya-banki.js`) — dagleg samantekt posi-sala vs. bankainnlögn (EKKI stakar færslur)

## Navigation Model

- **Engin ný yfirsíða þarf.** Hvert aðgengi lifir þar sem notandinn er nú þegar að vinna (Hreyfingarlisti fyrir afgreiðslufólk, Bókhald·Hrágögn fyrir bókhaldsyfirferð, Kröfur fyrir gloppu-eftirlit) — þetta er meðvituð ákvörðun Agnars, ekki vanræksla.
- **Dýpt: 1 smellur frá flipanum sem fyrir.** Hnappur → modal/panel, aldrei ný síðuleið (sama mynstur og núverandi Teya-spjald).
- **Sameiningarpunkturinn er GÖGNIN, ekki viðmótið.** Hver nýr "innsogs"-aðgangsstaður sem bætist við (t.d. stök Teya-færsla þegar `teya_faerslur` fær gögn) á að lesa sömu Supabase-töflu/sama flokkunarfall og hinir, ekki finna upp sína eigin reglu (sjá Naming Conventions).

## Content Hierarchy

### Hrátt Stólpi (Hreyfingarlisti-modal)
1. Reikningalisti, nýjasta efst — frumheimild fyrir hraðaleit á einu reikningsnúmeri/kt
2. Leit + röðun á alla dálka
3. Árhnappar (2023–2026)

### Hrágögn (Bókhald)
1. `tafla`-val (hvaða heimild) + ár + félag — notandi velur heimild fyrst
2. Taflan sjálf með `telst`/`astaeda` dálki — af hverju er þetta (ekki) í tekjum
3. PDF/fylgiskjala-hlekkir
4. Excel/CSV-útflutningur

## User Flows

### „Stemmir þetta ár?" (algengasta notkunin, mælt af þessari lotu: 10+ beiðnir um þetta nákvæma orðalag síðustu daga)
1. Agnar spyr „stemmir 2026" í spjalli eða fer sjálfur í Bókhald·Hrágögn
2. Kerfið (eða Claude) les `/api/bok-hragogn?tafla=stolpi&ar=2026` — EIN heimild
3. Finnist gloppa → natalie-stíl mæling (aldrei leiðrétt í sömu svipan) → listi í „Kröfur"-flipa EF það er raunveruleg aðgerð sem Agnar þarf að taka
4. Finnist hrein gagnagloppa (vantar röð í frumtöflu) → bakfyllt beint með heimild skráðri í `heimild`-dálki (sjá fordæmi 20.12.2026, 5 reikningar 108305–108309)

### „Finna einn reikning hratt" (afgreiðslufólk, ekki bókhald)
1. Opna Hreyfingarlisti → Hrátt Stólpi
2. Leita að nafni/kt/reikningsnúmeri
3. Sjá stöðu + greiðsludag beint

## Naming Conventions

| Hugtak | Heiti í viðmóti | Athugasemd |
|---|---|---|
| Heimildartafla fyrir Stólpa-línu | `uppruni: 'stolpi'` | Notað í `_bok-hragogn.js`; nota sama gildi alls staðar |
| Telst línan í tekjum ársins? | `telst` (bool) + `astaeda` (texti) | EKKI finna upp nýjan „flokkur"-dálk — þessi tveir duga og eru þegar notaðir á 5 heimildum |
| Óháð PDF-hlekkur á línu | `pdf_url` + `fylgiskjol[]` | Sama lögun fyrir Stólpa, Payday, Teya |
| „Hrátt" viðmót | Ótengt/óflokkað (t.d. Hrátt Stólpi) ber ALLTAF fótaskriftina „ekkert flokkað, ekkert skrifað" svo enginn ruglar því saman við Hrágögn-flipann sem ER flokkaður |

## Component Reuse Map

| Eining | Notuð á | Mismunur |
|---|---|---|
| `_bok-hragogn.js` (stolpiAr/teyaAr/bankiAr/reikningarAr/paydaySlokkAr) | Bókhald·Hrágögn (brunaholf) | Flokkar (`telst`), reiknar mánaðasummur, tengir PDF |
| `/api/stolpi-hratt` (nýtt 20.12.2026) | Hreyfingarlisti·Hrátt Stólpi (slokkvitaeki) | ENGIN flokkun — vísvitandi hrátt, les beint `stolpi_reikningar` tegund=reikningur. Sama heimildartafla og `stolpiAr`, mismunandi umfang (sleppir kredit) og tilgangur (fljótleg uppfletting, ekki tekjustemming) |
| `/api/teya-pickup` (nýtt 20.–21.12.2026) | Hreyfingarlisti-posaspjald | Ræsir ytri sókn, skrifar í `teya_faerslur` — þegar þetta fyllist verður `teyaAr()` í `_bok-hragogn.js` fyrsta sem fær raunveruleg gögn án breytinga |
| `payday_invoices_slokk` | Bæði Hrágögn (Slökkvitæki-Payday) og framtíðar Hreyfingarlisti-hnappur (ekki byggður enn) | Ein tafla, ein heimild — ekkert tvíhlaðið enn |

## Content Growth Plan

- **Stólpi**: FAST — gagnasafn lokað 07.05.2026 við kerfisskipti, vex ekki lengur. Núverandi 2 aðgengi duga.
- **Teya**: VEX mánaðarlega um leið og `/api/teya-pickup` er notað reglulega — `teyaAr()` er þegar tilbúin að taka við því án viðbótarvinnu.
- **Payday**: VEX daglega (`payday_invoices_slokk`, 617 raðir núna) — nú þegar í Hrágögnum; Hreyfingarlisti-hnappur fyrir Payday er OBYGGÐUR, lágforgangs (Agnar nefndi hann sem valkvæða framtíðarviðbót, ekki pöntun).
- **Banki**: vex daglega, þegar í `bankiAr()`.

## URL Strategy

Ekkert breytist — hvorugt appið notar slóðir fyrir þetta efni (hash-view + modal). API-mynstrið sem þegar er staðfest og á að endurnýta:

- `GET /api/bok-hragogn?tafla=<stolpi|teya|banki|reikningar|payday_slokk>&ar=<YYYY>&felag=<slokkvitaeki|brunaholf>`
- `GET /api/stolpi-hratt?ar=<YYYY>` (hrátt, slokkvitaeki-eingöngu, Hreyfingarlisti)

Framtíðar-viðbætur (t.d. Payday-hnappur í Hreyfingarlista) eiga að fylgja `tafla=`-mynstrinu frekar en að finna upp nýjan reit.

## Opin spurning (ekki svarað af Agnari — hoppaði yfir hana 21.12.2026)

Hvort AÐALSVÆÐIÐ fyrir „stemmir þetta?" eigi að vera gloppu-listinn (Kröfur-flipinn) eða
hrái listinn sjálfur (Hrágögn/Hrátt Stólpi) er enn ósvarað. Núverandi notkunarmynstur
þessarar lotu (sjá beiðnalistann) bendir sterklega á gloppu-listann — nánast allar
"stemmir þetta" fyrirspurnir enda í að finna og laga STAKAR gloppur, ekki að lesa alla
töfluna. Mælt með að Kröfur-flipinn haldi áfram að vera fyrsta skrefið.
