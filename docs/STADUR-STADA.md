# Staða staðar — EIN heimild (`v_stadur_stada`)

> **Sama kvöld (29.11.2026) bættist gagnalíkanið við:** `kerfi` + `thjonusta` + `v_thjonusta_stada` og reglurnar átta í `docs/GAGNALIKAN.md`.
> `v_stadur_stada` les nú mánuð slökkvitækja og stöðu brunakerfis úr `thjonusta` (blobbið er varaleið) og ber `thjonustur[]` aftast.

Sett upp 29.11.2026 með fullnaðarheimild Agnars („koma þessu í lag"). Skilgreining og afturköllun:
`../brunaholf/sql/2026-11-29_stadur_stada.sql`. Úttektin sem leiddi til þess: `docs/UTTEKT-SAMHENGI-20261129.md`.

## Hvað þetta leysir

Sama staðreyndin um stað bjó á fimm stöðum og hver lesari átti sína forgangsröð:

| Heimild | Hvar | Hver las hana |
|---|---|---|
| Handvirkur mánuður + geymt gildi | `app_settings.settings.arsskodun_customers[fid].inspect_month` (+ `_manual`) | 153, 199, 187, 175, 317, 219, gáttin (v_next_inspection) |
| Mánuður úr skýrslu | `arsskodun_report_facts.inspect_month` | 153, 199, v_stadur_yfirlit, v_next_inspection |
| Mánuður úr úttektarreikningi | `uttekt_reikningur_facts.inspect_month` (um `v_skodunar_manudur`) | 153, v_stadur_yfirlit, v_next_inspection — **ekki 199** |
| Næsta skoðun tækja | `uttaeki.next_insp` | 153 og 199 sem síðasta vörn — **ekki 312/175/185** |

Mælt 29.11.2026 áður en nokkru var breytt: **238 af 644 stöðum í þjónustu** báru tvö eða fleiri ólík mánaðargildi eftir heimild;
prófíllinn (199) las ekki reikningsmánuðinn sem listinn (153) las (166 staðir); 312 og 153 voru sammála en 199 ekki.

## Reglan — á EINUM stað

`v_stadur_stada` er ein röð per lifandi stað (`fyrirtaeki.deleted_at is null`). Mánuðurinn:

1. `handvirkt` — `inspect_month_manual = true` í blobbinu (Agnar valdi).
2. `blob` — geymt `inspect_month` í blobbinu (regla Agnars 16.07.2026: geymt gildi má aldrei tapa fyrir skýrslu, dæmi fid 604).
3. `skyrsla` — nýjasta `arsskodun_report_facts` sem ber mánuð.
4. `reikningur` — nýjasti `uttekt_reikningur_facts` sem ber mánuð (kreditfærðir Stólpa-reikningar undanskildir).
5. Annars `null`. **Tæki eru aldrei mánuðurinn** (Agnar: „virk tæki hafa enga þýðingu … skýrsla og invoice ráða alltaf").
   Þau standa til hliðar í `manudur_taeki`, og `manudur_agiskun` = mánuður eða tækjamánuður, merkt sem ágiskun.
   Mælt 29.11.2026: enginn staður í þjónustu á mánuð AÐEINS úr tækjum, svo reglan kostar ekkert í dag.

Þetta er sama forgangsregla og 153 átti; munurinn er að hún er reiknuð einu sinni og allir lesa útkomuna.

## Dálkarnir

| Hópur | Dálkar |
|---|---|
| Auðkenni | `fyrirtaeki_id`, `customer_base_id`, `kennitala`, `nafn`, `heimilisfang`, `stadur_nr`, `er_i_thjonustu`, `rekstrarfelag` (kt á >1 lifandi stað), `felag_stadir` |
| Mánuður | `manudur`, `manudur_heimild`, `manudur_agiskun`, `manudur_blob`, `manudur_handvirkur`, `manudur_skyrsla`, `manudur_reikningur`, `manudur_taeki`, `manudur_osammala` |
| Ár | `skyrsla_ar`, `skyrslur`, `skyrsla_taeki`, `reikningur_ar`, `reikningur_nr`, `reikningur_taeki`, `sala_sidast`, `uttektarsolur`, `par_klarad_ar`, `ar_blob`, `stada_ars` (skodad · reikningur_an_skyrslu · eftir) |
| Tæki | `taeki_lifandi` (allt nema `urelt`), `taeki_sidasta_skodun`, `taeki_naesta_skodun`, `taeki_misjafnir_manudir`, `taeki_count`, `count_source` (sama formúla og `v_stadur_yfirlit`) |
| Brunakerfi | `bru_i_thjonustu` (lykill í `brunakerfi_customers`), `bru_manudur`, `bru_skyrsla_ar`, `bru_kerfi_til_stadar` (`stadur_kerfi`) |
| Samningur · gátt · samskipti | `samningur_virkur`, `samningur_dags`, `i_gatt` (virkur `portal_users` á base), `samskipti_sidast`, `samskipti_postar` |
| Ósamræmi | `osamraemi text[]` — flokkarnir hér að neðan |

## Ósamræmisflokkarnir (`v_stadur_osamraemi`, ein röð per staður og flokkur)

| Flokkur | Merking | Hver lagar |
|---|---|---|
| `manudur_osammala` | blob ≠ skýrsla, eða reikningur víkur meira en einn mánuð frá skýrslu/blobbi. **Reikningur mánuðinn eftir skoðun er venja** (150 af 192, mælt 29.11.) og telst ekki | Agnar velur mánuð (📅-rofinn) eða skýrslan er endurlesin |
| `manudur_vantar` | í þjónustu, enginn mánuður í neinni heimild | skýrsla/reikningur vantar — líklega týndur kúnni eða nýr |
| `ar_blob_an_skjals` | blobbið segir „skoðað <ár>" en hvorki skýrsla né reikningur þess árs er til | finna skjalið eða leiðrétta blobbið |
| `ar_blob_a_eftir` | nýrri skýrsla til en blobbið veit | 266/270 samstilling, eða blobbið uppfært |
| `skyrsla_an_reiknings` / `reikningur_an_skyrslu` | nýjasta skýrslu- og reikningsár stangast á (≥2024) | rukkari / sara: vantar að rukka eða vantar skýrslu |
| `engin_taeki` | í þjónustu án lifandi tækja | kunnaskra / natalie (sjá ARSSKODUN-AUDIT-20261103) |
| `skodun_komin_a_tima` | í þjónustu, elsta `next_insp` liðin | rekstur — ekki gagnavilla |
| `taeki_misjafnir_manudir` | tækin á staðnum bera fleiri en einn `next_insp`-mánuð | tækjaskrá |
| `kt_vantar` | í þjónustu án kennitölu | Agnar (kt er hans) |
| `stadur_nr_vantar` / `tvitak_kt_nr` | rekstrarfélag án staðarnúmers / tveir staðir með sömu kt og nr | kunnaskra; sameining er ákvörðun Agnars (odin regla 15) |
| `bru_skjal_an_merkis` / `bru_merki_an_skjals` | brunakerfisskjal án merkis í `brunakerfi_customers`, eða öfugt | 147/272 |
| `samningur_an_thjonustu` | virkur þjónustusamningur á stað sem er ekki í þjónustu | kunnaskra |
| `blob_segir_ur_thjonustu` | blobbið ber `removed_from_service_at` en staðurinn er í þjónustu | 280 service-toggle |

Dagleg talning per flokk: `stadur_osamraemi_saga` (cron `stadur-osamraemi-maela`, 05:55). Heilsuspjaldið fær línu aðeins þegar heildartalan
breytist. Ekki stofna mál per röð; listinn ER lagfæringarlistinn.

## Lesararnir — hvar þeir standa

| Lesari | Staða 29.11.2026 |
|---|---|
| 312 CanonStadur (→ 77, 89, 175, 185, 317, companieslist) | les `v_stadur_stada`; gömlu lyklarnir (`inspect_month`, `report_year`, `invoice_year`, `taeki_count`, `count_source`) á hverri röð |
| 153 Ársskoðun | keðjan stendur, en viewið yfirskrifar mánuð + heimild þegar það svarar (`_ars._month_heimild`, `_ars._osamraemi`) |
| 199 prófíll (`loadInspectMonth`) | les viewið fyrst; gamla keðjan er varaleið |
| 187 ársreitir | les `Arsskodun._cache.list` → fær sama mánuð og 153 |
| Gáttin (`gatt.cjs`, `gatt-vikupostur.cjs`) | óbreyttur kóði; `v_next_inspection` er endurskilgreint ofan á viewið (gamla == nýja fyrir alla 1.309 staði, mælt) |
| Skrif | ÓBREYTT: 📅-rofinn, 153, 158, 219, 317 skrifa áfram í blobbið; viewið les það. Næsta skref er að skrifin verði atburðir í `stadur_atburdir` og blobbið falli |

## Atburðabókin `stadur_atburdir`

Ein röð per atburð með uppruna: `skyrsla`, `skyrsla_brunakerfi`, `reikningur`, `sala`, `skodun_slokkvitaeki` (per staður og dag úr `last_insp`),
`skodun_brunakerfi`, `samningur`, `yfirskrift_manudur`, `ar_handvirkt`, `thjonusta_taeki`. Einkvæm á `(tegund, heimild_tafla, heimild_id)`,
svo `stadur_atburdir_bakfylla()` (cron 05:45) má keyra hvenær sem er. Bakfyllt 29.11.2026: 8.772 atburðir. Hún er sagan; viewið er staðan.

## Reglur fyrir næstu lotu

- Nýr lesari á mánuð, ár, tæki, gátt eða samskipti staðar les `v_stadur_stada`. Ekki nýja keðju, ekki blobbið beint.
- Ný heimild (t.d. ný skýrslutafla) fer inn í viewið og bakfyllinguna, ekki í lesara.
- Breyting á reglunni er breyting á viewinu (sql-skrá með afturköllun), prófuð með `select count(*)` á móti fyrri útgáfu áður en hún er keyrð.
- Vörður: `tools/audit-canon-stadur.cjs` mælir enn `v_stadur_yfirlit`; `v_stadur_yfirlit.inspect_month == v_stadur_stada.manudur` fyrir alla staði í þjónustu (mælt 29.11.) og á að haldast svo.
