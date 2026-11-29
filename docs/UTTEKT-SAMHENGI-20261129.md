# Úttekt á samhenginu — rekstrarfélög · ársskoðun · brunakerfi · gátt · mánuðir · skýrslur · reikningar · samskipti

Mælt og lagað 29.11.2026 (lota með fullnaðarheimild Agnars: „Gef þér fullnaðarheimild til að koma þessu í lag").
Allt hér er mælt með SQL á lifandi grunni; hver lagfæring á afrit. Leiðarvísir nýja lagsins: `docs/STADUR-STADA.md`.

## Niðurstaðan í einni línu

Vandinn var ekki fyrst og fremst villur heldur uppbygging: sama staðreyndin bjó á fimm stöðum og hver lesari átti sína forgangsröð.
Nú er hún reiknuð á einum stað (`v_stadur_stada`) og listinn (153), prófíllinn (199), rekstrarfélagaborðin (312) og gáttin lesa sömu röðina.

## Mælt ÁÐUR en nokkru var breytt (644 staðir í þjónustu, 1.309 lifandi)

| Tenging | Mæling |
|---|---|
| Skoðunarmánuður: tvö eða fleiri ólík gildi eftir heimild (blob · skýrsla · reikningur · tæki) | **238** |
| … þar af blob ≠ reikningur (prófíllinn las ekki reikningsmánuðinn) | 166 |
| … þar af blob ≠ skýrsla | 33 |
| … þar af handvirkt valið og ósammála öðrum heimildum | 21 |
| Enginn mánuður í neinni heimild | 29 |
| Blobbið segir „skoðað <ár>" án skýrslu og án reiknings þess árs | 25 |
| Skýrsla til fyrir ár en enginn reikningur sama ár | 55 |
| Reikningur til fyrir ár en engin skýrsla sama ár | 62 |
| Staðir eyddir EN merktir í þjónustu | 12 |
| Í þjónustu án kennitölu | 3 |
| Tvítak (kt, stadur_nr) | 6 pör · fjölstaða-kt án staðarnúmers 8 félög (24 raðir, þar af Brunahólf 16) |
| Tæki: base ≠ base staðar | 210 (24 tóm · 186 greiðandi rekstrarfélags, rétt) |
| Tæki í þjónustu með liðna `next_insp` | 855 tæki á 105 stöðum |
| Úttektarskýrslur án staðar | 44 (8 með félag á einum stað) · tvítök 492 · dauðir hlekkir 182 |
| `arsskodun_report_facts`: skjal hangir á öðrum stað en facts | 38 (20 skjöl án staðar, 17 ólíkir, 11 sama base) · skjal horfið 37 |
| `brunakerfi_skyrslur` án `customer_base_id` | 18 af 18 |
| `skodunar_saga` sem vísar á tæki sem eru ekki til | 1.829 af 1.834 (öll apr.–maí 2026, hvergi í afritum) |
| Gáttin (`portal_users` 8 virkir) | 0 misræmi: allir á félagi með stað í þjónustu |
| Samskipti (`samskipti_tengd`, `samskipti_stada`) | 0 dauðir lyklar · `thjonustusaga` 53 á eyddum stöðum · samningar 8 á eyddum/horfnum stöðum |

Hvers vegna prófíll og listi sýndu sitt hvað: 199 `loadInspectMonth` las blob → skýrslu → tæki en **ekki** `v_skodunar_manudur` (reikningsmánuð),
sem 153 las. 312 (`v_stadur_yfirlit`) og gáttin (`v_next_inspection`) áttu hvort sína keðju til viðbótar.

## Hvað var byggt (brunaholf/sql/2026-11-29_stadur_stada.sql, keyrt live)

1. **`v_stadur_stada`** — ein röð per lifandi stað: mánuður með heimild, ár, tæki, brunakerfi, samningur, gátt, samskipti, `osamraemi[]`.
2. **`v_stadur_osamraemi`** — lagfæringarlistinn, ein röð per (staður, flokkur).
3. **`v_next_inspection`** endurskilgreint ofan á viewið; gáttin breytist ekki (gamla == nýja fyrir alla 1.309 staði, mælt).
4. **`stadur_atburdir`** — atburðabókin, bakfyllt með 8.772 atburðum, cron 05:45.
5. **`stadur_osamraemi_saga`** + `stadur_osamraemi_maela()` — dagleg talning per flokk, cron 05:55, lína á heilsuspjald þegar talan breytist.

Kóði (slokkvitaeki): 312 les `v_stadur_stada` (gömlu lyklarnir varðveittir), 199 les viewið fyrst, 153 yfirskrifar keðjuna með viewinu
þegar það svarar. Gamla keðjan stendur sem varaleið sé viewið tómt.

## Gögn leiðrétt (afrit í `backup_20261129_samhengi_*`)

| Lagfæring | Raðir |
|---|---:|
| Eyddar raðir merktar í þjónustu → merkið tekið af (9 áttu lifandi systkini í þjónustu, 1906 á 1 tæki + 1 skjal, systkini 1905 ekki í þjónustu) | 12 |
| Tæki án `customer_base_id` → base staðarins | 24 |
| `brunakerfi_skyrslur` án base → base staðarins | 18 |
| Skjöl án staðar þar sem félagið á nákvæmlega einn lifandi stað → sá staður | 11 |
| Skjöl án staðar sem skýrslustaðreynd var lesin úr fyrir tiltekinn stað → sá staður | 8 |
| Fjölstaða-kt án `stadur_nr` → næsta lausa númer (sameining tvítaka er ákvörðun Agnars, odin regla 15) | 24 |

Ekki snert, með ástæðu: 186 tæki með base greiðanda (Heimaleiga o.fl.) — það er rétt; sölur og reikningsskjöl með annan base en staðinn
(greiðandi); `arsskodun_report_facts` með skjal á öðrum stað (PK er `fyrirtaeki_id`, þarf endurlestur um 270); `skodunar_saga` (dauð).

## Staðan EFTIR (v_stadur_osamraemi, 29.11.2026)

| Flokkur | Í þjónustu | Athugasemd |
|---|---:|---|
| `skodun_komin_a_tima` | 105 | rekstur, ekki gagnavilla |
| `manudur_osammala` | 192 → **89** með réttri reglu | 150 af 192 voru reikningur = skýrsla + 1 mánuður, sem er venjan. Fínstillingin (flutningur c) **beið svars í Supabase og er ÓKEYRÐ**; skráin ber lokastöðuna |
| `reikningur_an_skyrslu` | 52 | vantar skýrslu eða skjalatengingu |
| `engin_taeki` | 46 | sbr. ARSSKODUN-AUDIT-20261103 (42 þá) |
| `skyrsla_an_reiknings` | 44 | vantar að rukka eða reikningur ótengdur |
| `manudur_vantar` | 30 | líklega týndir eða nýir kúnnar |
| `taeki_misjafnir_manudir` | 9 | |
| `tvitak_kt_nr` | 0 eftir númerun (var 7) | |
| `ar_blob_an_skjals` | 5 | |
| `kt_vantar` | 3 | 872 Smiðsbúð herbergisleiga · 1638 Tannlæknastofa Skipholti 50d · 1637 Rentur Fagraberg 18 — **Agnar** |
| `ar_blob_a_eftir` | 2 | |
| `bru_skjal_an_merkis` · `blob_segir_ur_thjonustu` | 1 · 1 | |
| **Staðir í þjónustu með eitthvert ósamræmi** | 350 → **263** með réttri reglu | af 644 |

## Hvernig þetta var sannreynt

- `select count(*)` á viewinu á móti fyrri heimildum áður en það var búið til (1.309 / 644 / 30 án mánaðar).
- Gamla `v_next_inspection` endurreiknuð inline á móti nýju: 0 ólíkir staðir af 1.309.
- `v_stadur_yfirlit.inspect_month` á móti `v_stadur_stada.manudur`: 0 ólíkir af 644 í þjónustu.
- Viewin lesin með publishable-lyklinum (anon): 644 raðir í þjónustu, `v_next_inspection` 1.309.
- `node --check` á 153/199/312; `node tools/audit-all.cjs --static`: 84 verðir, allir grænir á hreinu master-eintaki; á greininni varð
  `audit-taekjatolur` rauður (153 og 360 verða að bera sama `?v=`) og var lagaður; `audit-agentar` rauður á ósammerktri skrá
  (`docs/STADUR-STADA.md` var ekki til í commit) — endurmælt eftir commit.
- Netvörður (agent) lesinn yfir 153/199/312 áður en sameinað er.

## Netvörður (29.11.2026, eftir fyrstu útgáfu) — CUTS-A-WIRE → vírarnir tengdir

- **V1 handvirkt val á móti 60 s skyndiminni:** 153 og 199 lesa blobbið í vafranum FYRST (ferskt); canon ræður aðeins skýrslu-/reikningsmánuði.
- **V2 vörðurinn:** `tools/audit-canon-stadur.cjs` endurskrifaður á `v_stadur_stada`: þrjú kyrrstæð próf (reglan í sql-skránni, dálkar 312, síur 153/199)
  og lifandi próf aðeins með 200. **anon-lykillinn les ekki lengur kjarnatöflurnar né `v_stadur_yfirlit` (401 síðan ~24.11.2026)** — gamli
  vörðurinn var rauður á master án þess að kóði hefði bilað. Stökkbreytt: bull-dálkur í 312 → RAUTT, sían tekin úr 153 → RAUTT.
- **V3 mælt í grunninum:** mánuður 153 == `v_stadur_stada.manudur` fyrir alla 644 í þjónustu (0 munur). Árin sem 312 ber áfram í
  `nextDateOf` viku á 377 stöðum af því að `reikningur_ar` tók sölur og reikningsskjöl með → lagað: `skyrslufacts_ar`/`reikningsfacts_ar`
  (nákvæmlega formúla `v_stadur_yfirlit`) bætt aftast og 312 ber þau sem `report_year`/`invoice_year`; `taeki_count` sama formúla (1 munur → 0).
- **Öryggi:** anon-heimildin á viewin og töflurnar nýju var dregin til baka sama dag (viewið ber kt, nafn, heimilisfang; `fyrirtaeki` sjálf er lokuð anon).
  Appið les sem `authenticated` (db.js), gáttin með þjónslykli.
- **Flutningur (d)** `stadur_stada_lokun_anon_og_facts_ar` (viewið með facts-árunum + osammála-reglunni) **beið svars í Supabase og er ÓKEYRÐUR**
  þegar þetta er skrifað; revoke-hlutinn var keyrður sér. **312 má ekki fara í loftið á undan honum** (biður um dálka sem viewið hefur þá ekki).

## Sama kvöld: gagnalíkanið (Agnar: „gera þetta almennilega … fleiri tegundir af þjónustum")

`kerfi` (15 þjónustutegundir sem gögn), `thjonusta` (ein röð per stað og kerfi; bakfyllt 1.309 + 34 + 2 + 1), `stadur_atburdir.kerfi`,
`v_thjonusta_stada`, `thjonusta_setja()`, kveikjur sem renna gömlu skrifunum inn, næturs-samstilling. `v_stadur_stada` les nú `thjonusta`.
Prófað í báðar áttir á prófastað, enginn tvítekinn atburður. Reglurnar átta: `docs/GAGNALIKAN.md`. SQL: `brunaholf/sql/2026-11-29_gagnalikan_thjonusta.sql`.

## Það sem bíður

1. **Agnar:** kennitölur á 3 staði í þjónustu; hvort tvítökin eru sami staður (Suðurvangur 19 ×2, Hótel Laxnes ×2, Pitstop ×2, E fasteignafélag ×2, Akrotiri/Funahöfði 7, BE cars ×2).
2. **Flutningur (d)** `stadur_stada_lokun_anon_og_facts_ar` (ber líka (c) osammála-regluna): keyra úr sql-skránni; þá verður `manudur_osammala` 89, ekki 192, og 312 má birtast.
3. Skrifin: 📅-rofinn, 153, 158, 219, 317 skrifa enn í blobbið. Næsta skref er að þau verði atburðir (`yfirskrift_manudur`) og viewið lesi þá á undan blobbinu; svo fellur blobbið.
4. 187 og 175 lesa áfram gegnum 153/312 (rétt gildi), en eiga að lesa `v_stadur_stada` beint með heimild og `osamraemi` á röðinni.
5. `arsskodun_report_facts` 17 + 37 raðir: endurlestur skýrslna (270) fyrir þá staði.
6. `skodunar_saga`: ákveða hvort taflan á að lifa; hún vísar á ekkert.
7. Tækjaskrá: 197 tæki með `next_insp ≠ last_insp + 1 ár`, 9 staðir með misjafna mánuði.
