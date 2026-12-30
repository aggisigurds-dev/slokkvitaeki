# GAGNALÍKANIÐ — reglurnar sem koma í stað hinna (29.11.2026)

Agnar 29.11.2026, eftir þrjá mánuði af tólf tíma dögum við að samstilla rekstrarfélög, ársskoðun, brunakerfisskoðun, þjónustugátt,
dagsetningar, mánuði, skýrslur, reikninga og samskipti: „Væri gott að gera þetta bara almennilega … það fara að bætast við fleiri
tegundir af þjónustum … þú mátt alveg endurskipuleggja grunninn, hunsa reglur og búa til nýjar reglur í staðinn."

Þetta skjal er stjórnarskrá gagnalíkansins. Þar sem eldri regla í CLAUDE.md, RAFKERFI.md, STADREYNDIR.md eða agent-skrá stangast
á við þessar átta, gilda þessar. Skilgreiningarnar sjálfar: `../brunaholf/sql/2026-11-29_stadur_stada.sql` og
`../brunaholf/sql/2026-11-29_gagnalikan_thjonusta.sql`. Úttektin sem leiddi til þessa: `docs/UTTEKT-SAMHENGI-20261129.md`.

## Átta reglur

**R1 · Staðurinn er einingin.** Félag er kennitala (`customers_base`). Staður er kennitala + staðarnúmer (`fyrirtaeki`, `stadur_nr`).
Allt hangir á `fyrirtaeki_id`. Rekstrarfélag er ekkert sérstakt: félag með fleiri en einn stað. Staðir rekstrarfélags eru aldrei
sameinaðir eða eyddir; greiðandi (`customer_base_id` á sölu, reikningi, tæki) má vera annað félag en staðurinn og það er rétt, ekki villa.

**R2 · Hver þjónusta er röð í `thjonusta`, aldrei boolean á staðnum og aldrei blobb.** `thjonusta(fyrirtaeki_id, kerfi)` segir hvort
staðurinn er í þessari þjónustu, frá hvenær, til hvenær, hve oft, og skoðunarmánuðinn með heimild. `fyrirtaeki.er_i_thjonustu`,
`app_settings.arsskodun_customers` og `brunakerfi_customers` eru arfleifð: kveikjur renna skrifum þaðan inn í `thjonusta` þar til
skrifararnir eru færðir, og þá falla þau.

**R3 · Þjónustutegund er gögn, ekki kóði.** Ný tegund (sprinkler, eldhús, neyðarlýsing, hvað sem kemur) er EIN röð í `kerfi`:
kóði, heiti, tíðni, staðall, teymi, hvaða skýrslutegund og viðskiptategund ber hana. Enginn plástur, ekkert nýtt blobb, engin ný
keðja. `sjalfstaed=false` eru hlutar annarrar þjónustu (slöngukefli og reykskynjarar eru hluti slökkvitækjaheimsóknar).

**R4 · Staðreynd er atburður með heimild.** Skoðun, skýrsla, reikningur, sala, samningur, póstur, handvirk yfirskrift: ein röð í
`stadur_atburdir` með stað, kerfi, dagsetningu, heimild og lykli í heimildina. Einkvæm á `(tegund, heimild_tafla, heimild_id)`, svo
bakfylling má keyra hvenær sem er. Sagan er aldrei yfirskrifuð; ný staðreynd er nýr atburður.

**R5 · Staða er reiknuð, aldrei geymd.** „Síðasta skoðun", „næsta skoðun", „skoðunarmánuður", „búið í ár", „vantar að rukka" eru dálkar
í viewum: `v_thjonusta_stada` (per staður og kerfi) og `v_stadur_stada` (per staður). Mánaðarreglan er ein og hún býr þar:
handvirkt > geymt gildi > nýjasta skýrsla > nýjasti reikningur; tæki eru aldrei mánuðurinn. Enginn lesari reiknar sína eigin útgáfu.

**R6 · Allir lesa viewin.** Listi, prófíll, rekstrarfélagaborð, bílstjóri, gátt, Jarvis, agentar: `v_stadur_stada` og `v_thjonusta_stada`
(gegnum 312 CanonStadur í vafranum). Nýr lesari sem les blobbið, `er_i_thjonustu` eða `arsskodun_report_facts` beint fyrir stöðu er
brot á R6. Vörður: `tools/audit-canon-stadur.cjs`.

**R7 · Skrif fara um eitt fall.** `thjonusta_setja(stadur, kerfi, í_þjónustu, mánuður, handvirkt, af)` skrifar `thjonusta`, atburð OG
speglar í gömlu staðina á meðan þeir lifa. Það stöðvar aldrei vistun (ALLTAF LEYFA VISTUN); villa í speglun fellur niður hljóðlaust í
kveikju, aldrei í viðmóti. Skrif í gömlu staðina beint eru leyfð þar til plásturinn er færður, og kveikjurnar sjá um rest.

**R8 · Ósamræmi er listi, ekki mál.** `v_stadur_osamraemi` og `osamraemi[]` í `v_thjonusta_stada` eru lagfæringarlistinn; `stadur_osamraemi_saga`
telur daglega per flokk og heilsuspjaldið fær línu aðeins þegar talan breytist. Ekkert samþykkismál, ekkert verk á Verkefnalistann per
röð. Það sem þarf ákvörðun Agnars (kennitala, sameining, þjónustustaða) er merkt þannig í flokknum og bíður þar.

## Hvað er hvar

| Hugtak | Sannleikurinn | Lesið úr | Arfleifð sem rennur inn með kveikju |
|---|---|---|---|
| Staður, félag | `fyrirtaeki`, `customers_base` | `v_stadur_stada` | — |
| Í þjónustu (per kerfi), frá/til | `thjonusta` | `v_thjonusta_stada.i_thjonustu`, `v_stadur_stada.thjonustur[]` | `fyrirtaeki.er_i_thjonustu`, lykill í `brunakerfi_customers`, `stadur_kerfi.thjonustuadili` |
| Skoðunarmánuður | `thjonusta.manudur` + `manudur_heimild` | `v_thjonusta_stada.manudur`, `v_stadur_stada.manudur` | `arsskodun_customers[fid].inspect_month(_manual)`, `brunakerfi_customers[fid].inspect_month` |
| Skoðun, skýrsla, reikningur, sala, samningur | `stadur_atburdir` (með `kerfi`) | `v_thjonusta_stada.sidasta_skodun / skyrsla_ar / reikningur_ar` | `customer_documents`, `solur`, `uttaeki.last_insp`, `brunakerfi_skyrslur`, `thjonustusamningar` (bakfyllt nóttina 05:45) |
| Tæki | `uttaeki` (slökkvitæki, slöngur, skynjarar) | `v_stadur_stada.taeki_*` | — |
| Gátt | `portal_users` (per félag) | `v_stadur_stada.i_gatt` | — |
| Samskipti | `samskipti_tengd` (reiknað 05:35), `thjonustubeidni` | `v_stadur_stada.samskipti_*` | — |
| Þjónustutegund | `kerfi` | — | `flokkar_krofur.kerfi`, `stadur_kerfi.kerfi` (sömu kóðar) |

## Hvernig ný þjónustutegund bætist við (prófsteinninn)

1. `insert into kerfi (kodi, heiti, sjalfstaed, tidni_man, stadall, teymi, skyrslutegund, vidskiptategund, rod) values (…)`.
2. Staður fer í þjónustuna: `select thjonusta_setja(<fyrirtaeki_id>, '<kodi>', true, <mánuður>, false, '<hver>')`.
3. Skýrsla/reikningur fær `kerfi` í `stadur_atburdir` gegnum `vidskiptategund`/`skyrslutegund` kerfisins (bakfyllingin merkir).
   Frá 30.11.2026 (`sql/2026-11-30_skyrsla_atburdur_ur_kerfi.sql`): skýrsla úr appinu verður að atburði STRAX. Kveikjan
   `trg_cd_skyrsla_atburdur` á `customer_documents` les `kerfi.skyrslutegund` og heldur atburðinum samstiga röðinni (ný, breytt, eydd)
   fyrir allar tegundir nema `uttektarskyrsla` og `brunakerfi`, sem halda næturbakfyllingunni. Fyrir þann dag varð skýrsla nýrrar
   tegundar aldrei að atburði (mælt: úðakerfisskýrsla úr 539). Fyrirmyndir: úðakerfi (539/541) og stigleiðsla (543/544).
4. `v_thjonusta_stada` sýnir röðina með síðustu/næstu skoðun og ósamræmi. Ekkert annað þarf. Ef eitthvað annað þarf er það brot á R3.

## Það sem enn er arfleifð (færist, í þessari röð)

1. Skrifararnir sem skrifa `er_i_thjonustu` beint (114, 153, 158, 175, 188, 198, 280, 490) og mánuð í blobbið (153, 158, 199, 219, 317) →
   `thjonusta_setja`. Kveikjurnar halda þeim réttum á meðan.
2. Lesarar sem lesa blobbið fyrir stöðu (40 plástrar lesa `arsskodun_customers`, flestir fyrir annað en mánuð: akstur, áminningar, sögu) →
   `v_stadur_stada` / `v_thjonusta_stada` fyrir mánuð og ár; hitt (akstur, áminning, nótur) fær sína dálka í `thjonusta` eða atburði.
3. `brunakerfi_customers` (147, 272) → `thjonusta` + `v_thjonusta_stada` þar sem `kerfi='brunavidvorunarkerfi'`.
4. `stadur_kerfi.thjonustuadili` → `thjonusta.i_thjonustu`; `stadur_kerfi` heldur áfram að lýsa hvað er TIL á staðnum (kerfi til staðar),
   `thjonusta` segir hvað VIÐ þjónustum.
5. Þegar enginn skrifar lengur í blobbið: kveikjan `trg_thjonusta_fra_blob` af, blobbið lesið aðeins fyrir söguna (`history`).

## Prófað 29.11.2026

- Blobb → kveikja → `thjonusta`: `inspect_month` 7 handvirkt skrifað beint í `arsskodun_customers` fyrir prófastað → `thjonusta` 7 handvirkt + atburður.
- `thjonusta_setja` → `thjonusta` + spegill í blobbið (færslan búin til) → kveikjan sá spegilinn sem óbreyttan (enginn tvítekinn atburður).
  Netvörður fann að með `p_handvirkt=false` gaf fallið heimildina 'handvirkt' en kveikjan 'blob' → lagað, sama heimild báðar leiðir (gagnalikan_5).

## Það sem netvörðurinn skráði (29.11.2026)

- **Hörð eyðing staðar:** `thjonusta.fyrirtaeki_id` er FK með `on delete cascade` — hörð eyðing (110 hreinsun göngukúnna, 🗑️ í 00-legacy)
  tekur þjónusturaðirnar með; atburðirnir standa (enginn FK). Opinbera leiðin er áfram soft-delete (160, `deleted_at`).
- **Kveikjan á `app_settings`** vefur allt í `exception when others then return NEW` og stöðvar aldrei vistun. Eina undantekningin sem
  PL/pgSQL grípur ekki þannig er `QUERY_CANCELED` (statement_timeout): skrif sem breytir mánuði á hundruðum staða í EINNI vistun (bulk-
  innflutningur) kostar ~3 setningar per stað og gæti farið yfir þak anon-lykils (3 s). Mæla fyrsta slíka innflutning áður en hann verður rútína.
- **Blobb sem gamall biðlari skrifar yfir** („síðasti vinnur") lætur nú líka `thjonusta` fylgja og skilur eftir atburð — sama áhætta og áður,
  en nú með slóð.
- **Vafrinn:** fái 312 401 á `v_stadur_stada` (notandi ekki á `authenticated`) skráist `canon_stadur_load_failed` í `app_problems` og 153/199
  falla á gömlu keðjuna. Flóð þar eftir birtingu þýðir að „ein heimild" er dauð í vafra þótt hún sé rétt í grunninum — líta eftir því.
- Bakfyllt: slökkvitæki 1.309 raðir (644 í þjónustu, 614 með mánuð, 39 handvirkt) · brunaviðvörunarkerfi 34 · vatnsúðakerfi 2 · slökkvikerfi eldhús 1.
- `v_stadur_stada.manudur` == `v_stadur_yfirlit.inspect_month` fyrir alla 644 í þjónustu fyrir og eftir að viewið fór að lesa `thjonusta`.
