# Kaldhleðsla á leiðum Slökkvitækis — mæling 30.12.2026

Verk: Verkefnalisti `708f5b69` „[Vefúttekt · P2] Mæla kaldhleðslu á leiðum Slökkvitækis“.
Hér er aðeins mælt. Engu var breytt í hleðslunni, engin gögn skrifuð.
Mælt kl. 02:31–03:10 UTC. Mælingum var hætt kl. 03:10 að beiðni (pása), svo sumt stendur **ÓMÆLT** og er merkt þannig (kafli 9).

## 1. Úrskurður

1. **Allt JS-ið hleðst alltaf.** 12 JS-skrár, 3.258–3.265 kB á vír (Brotli; miðgildi raðanna sex) og 11.978–12.001 kB óþjappað, eins á öllum þremur leiðum og báðum tækjum (54 keyrslur).
2. **Þrír fjórðu af því keyra ekki.** Aðeins 25 % (Þjónustuborð), 27 % (prófíll) og 26 % (Ársskoðun) af JS-stöfunum keyra frá ræsingu og þar til sýnin er nothæf og kyrr.
3. **Biðin liggur eftir DOMContentLoaded.** Á tölvu er DCL 2,7–3,0 s, hulan lyftist eftir 5,8–7,8 s og notandinn getur unnið eftir 11,5 s (Þjónustuborð), 7,0 s (prófíll) og 7,8 s (Ársskoðun).
4. **Þjónustuborðið er hægast þótt efnið komi fyrst.** Efnið er komið eftir 3,1 s, hulan lyftist eftir 6,3 s, en síðasta hleðslumerkið („Sæki tæki mánaðarins …“ í Yfirsýnarröndinni) hverfur ekki fyrr en eftir 10,4–13,1 s.
5. **Sími 390 × 844:** óheftur 10,6 / 5,9 / 7,0 s (borð / prófíll / ársskoðun). Með örgjörva hægðan 2× og 10 Mb/s neti 18,9 / 19,5 / 19,2 s.
6. **Tíu þyngstu einnar-leiðar skrárnar vega 385 kB á vír, 12 % af JS-inu.** Stærri hópurinn er 147 skrár sem keyra 10 % eða minna á öllum þremur leiðum: 1.090 kB, 34 % af JS-inu.
7. **Allar tímatölur eru mældar á vél undir álagi** (44–100 % örgjörvaálag frá annarri vinnu á sömu vél). Fjöldi beiðna og kB eru óháð álaginu; tímarnir eru efri mörk. Tímar á kyrri vél eru ÓMÆLDIR.

## 2. Aðferð

| Atriði | Hvernig |
|---|---|
| Tól | `tools/maelingar/kaldhledsla-leidir.cjs` (tímar, beiðnir, stærðir) og `tools/maelingar/thekja-leida.cjs` (hvað af JS-inu keyrir, per skrá). Bæði ný í þessari grein. |
| Vafri | Playwright 1.61.1, `chromium-headless-shell` (hausalaus). Nýtt vafraferli fyrir hverja keyrslu = nýr prófíll og tómt skyndiminni; þjónustuverkamenn (service workers) lokaðir. |
| Sannreynt að vafrinn teikni | `requestAnimationFrame` taldi 64–425 köll á fyrstu 10 s í hverri keyrslu og `visibilityState` var `visible` í öllum. Falinn flipi sem teiknar ekki hefði gefið 0. |
| Vefur | Lifandi vefurinn `slokkvitaeki.netlify.app`, innskráð sem lotuaðgangurinn (uid 10, Admin). Kakan var aðeins í umhverfisbreytu, aldrei í skrá. |
| Skrif | Öll skrif stöðvuð í vafranum: `POST/PATCH/PUT/DELETE` á allt sem er ekki kyrrstæð skrá fékk tómt `200` án þess að fara á þjóninn; `sendBeacon` og `keepalive`-fetch gerð óvirk (MAELINGAR §17). Stöðvuð skrif sem sáust: `POST /rest/v1/year_factcheck` í 39 af 54 keyrslum. |
| Tölva | 1600 × 1000. |
| Sími | 390 × 844, `isMobile`, snerting, DPR 3, Android-vafrastrengur. „Heftur“ = örgjörvi hægður 2× (CDP) og net 10 Mb/s niður, 5 Mb/s upp, 60 ms töf. Þetta er eftirlíking í vafra á tölvu, ekki sími. |
| Keyrslur | 3 per leið og tæki, leiðirnar keyrðar til skiptis (borð, prófíll, ársskoðun, borð …), 2 s hlé á milli. Taflan sýnir miðgildi og [lægst–hæst]. |
| Vél | AMD Ryzen 5 7430U (12 þræðir), 15 GB minni, Windows 11. |

**Leiðirnar**

| Heiti | Slóð | Efni telst komið þegar |
|---|---|---|
| Þjónustuborð (`bord`) | `/#bord`. Ath.: `/` lendir á Sölu (`#sala`) hjá þessum aðgangi, ekki á Þjónustuborðinu. | `#view-bord` er virk og skuggarótin ber 20 eða fleiri takka, töflur eða reiti. |
| Fyrirtækjaprófíll (`profill`) | `/`, og `(window._openCompanySafe\|\|Companies.open.bind(Companies))(1404)` kallað um leið og fallið er til (0,5–1,4 s frá ræsingu). 1404 er prófunarfélagið „Test fyrirtæki“. | `Companies.currentId` er 1404, borðinn `.co-banner` er kominn í `#companies-main` og tækjalistinn (`.ut-list`), tómt-merkið eða fyrsta töfluröðin er teiknuð. |
| Ársskoðun (`arsskodun`) | `/#arsskodun` | Fleiri en 5 raðir (`tr._ars-row`, `._ars-card` eða `._arsm-row`) í `#view-arsskodun`. |

**Mælikvarðarnir**

- **Beiðnir:** allar HTTP-beiðnir frá ræsingu og þar til net og hleðslumerki hafa verið kyrr í 2,5 s.
- **JS flutt:** bæti á vír (haus + þjappað meginmál) fyrir skriftur. kB = 1024 bæti alls staðar í þessu skjali.
- **DCL:** `domContentLoadedEventEnd`.
- **Hula lyft:** ræsihulan `#boot-veil` farin.
- **Nothæf (gamla):** það seinna af „hula lyft“ og „efni komið“. Sama skilgreining og `tools/maelingar/kaldhledsla.cjs` notaði 16. og 17.12.2026, höfð með til samanburðar.
- **NOTHÆF:** sýnin teiknuð, hulan farin og **ekkert sýnilegt hleðslumerki** eftir í virku sýninni (`aria-busy="true"`, texti sem byrjar á „Sæki“, „Hleð“, „Hleður“ eða „Augnablik“, eða `#_co-settle-veil`). Tekið sem upphaf síðasta merkjalausa tímabilsins. Upplausn 250 ms.
- **Löng verk:** samanlögð lengd verka yfir 50 ms á aðalþræði fram að NOTHÆF.
- **Álag vélar:** meðalnýting allra kjarna meðan keyrslan stóð (`os.cpus()`), skráð í röðum með háan forgang.

**Tvær umferðir.** Fyrri umferðin (A, B, C) keyrði á venjulegum forgangi og skráði ekki álag. Eftir hana kom í ljós að vélin var nær fullnýtt af annarri vinnu. Seinni umferðin (A2, B2, C2) keyrði mæliferlið og vafrann á háum forgangi og skráði álagið. Báðar eru sýndar. Seinni umferðin er sú sem úrskurðurinn vitnar í.

**Útgáfan breyttist á meðan.** Sjö útgáfur sáust meðan mælt var: `afbf552` → `8d85914` → `43297a5` → `1f8e634` → `68a8204` → `7541b36` → `c769ce0`. Tólið les `build.json` í hverri keyrslu. Miðgildi JS-þyngdar raðanna sex liggur innan 8 kB (3.258–3.265 kB).

## 3. Taflan

Tímar í sekúndum, miðgildi [lægst–hæst] af 3 keyrslum. JS er 12 skrár í öllum 54 keyrslunum.

### 3.1 Tölva 1600 × 1000

**Röð A2: hár forgangur, útgáfur `43297a5` og `1f8e634`, kl. 02:50–02:53 UTC**

| Leið | Beiðnir | JS flutt kB | Flutt alls kB | REST-köll | DCL | Hula lyft | Efni komið | Nothæf (gamla) | NOTHÆF | Löng verk ms | Álag vélar % |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Þjónustuborð | 136 [130–140] | 3.260 | 6.125 [6.115–6.256] | 75 [69–76] | 3,0 [2,6–3,2] | 6,3 [5,2–7,1] | 3,1 [2,6–3,2] | 6,3 [5,2–7,1] | **11,5 [10,6–13,4]** | 2.861 [2.440–2.930] | 88 [78–100] |
| Prófíll | 198 [198–207] | 3.261 | 7.895 [7.808–8.082] | 137 [136–145] | 2,7 [2,6–3,1] | 5,8 [5,3–6,5] | 4,0 [3,8–4,5] | 5,8 [5,3–6,5] | **7,0 [7,0–7,7]** | 3.300 [3.063–3.400] | 96 [95–99] |
| Ársskoðun | 174 [174–175] | 3.260 | 6.268 [6.267–6.268] | 124 [124–125] | 2,9 [2,3–3,1] | 7,8 [7,1–8,4] | 6,8 [5,5–7,3] | 7,8 [7,1–8,4] | **7,8 [7,4–8,5]** | 4.870 [4.301–5.204] | 89 [86–100] |

**Röð A: venjulegur forgangur, útgáfa `afbf552`, kl. 02:31–02:34 UTC, álag ekki skráð**

| Leið | Beiðnir | JS flutt kB | Flutt alls kB | REST-köll | DCL | Hula lyft | Efni komið | Nothæf (gamla) | NOTHÆF | Löng verk ms |
|---|---|---|---|---|---|---|---|---|---|---|
| Þjónustuborð | 137 [130–139] | 3.262 | 6.178 [6.143–6.257] | 75 [69–76] | 2,8 [2,2–3,1] | 6,1 [6,1–6,6] | 2,9 [2,3–3,1] | 6,1 [6,1–6,6] | **11,2 [10,4–11,6]** | 2.822 [2.518–2.952] |
| Prófíll | 199 [198–205] | 3.262 | 7.920 [7.832–8.175] | 137 [137–140] | 2,7 [2,7–3,9] | 6,6 [5,0–7,2] | 3,9 [3,8–5,2] | 6,6 [5,0–7,2] | **8,4 [7,4–8,5]** | 3.488 [3.242–3.723] |
| Ársskoðun | 174 [167–175] | 3.263 | 6.294 [6.258–6.305] | 124 [117–125] | 2,7 [2,5–2,9] | 6,9 [5,7–7,6] | 6,3 [5,9–7,9] | 7,6 [6,9–7,9] | **7,6 [6,9–7,9]** | 4.680 [4.088–4.768] |

### 3.2 Sími 390 × 844, óheftur

**Röð B2: hár forgangur, útgáfa `68a8204`, kl. 02:57–03:00 UTC**

| Leið | Beiðnir | JS flutt kB | Flutt alls kB | REST-köll | DCL | Hula lyft | Efni komið | Nothæf (gamla) | NOTHÆF | Löng verk ms | Álag vélar % |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Þjónustuborð | 136 [135–136] | 3.265 | 6.126 [6.125–6.286] | 76 [75–76] | 3,0 [2,9–3,0] | 6,4 [5,8–6,5] | 3,1 [3,0–3,2] | 6,4 [5,8–6,5] | **10,6 [10,5–11,7]** | 2.236 [2.135–2.753] | 68 [62–83] |
| Prófíll | 195 [194–203] | 3.265 | 6.150 [6.061–6.308] | 136 [136–144] | 2,3 [2,1–2,9] | 5,4 [4,6–5,6] | 3,2 [2,9–4,2] | 5,4 [4,6–5,6] | **5,9 [5,8–6,6]** | 2.466 [2.300–3.028] | 78 [71–86] |
| Ársskoðun | 175 [171–175] | 3.264 | 6.325 [6.227–6.326] | 124 [123–124] | 2,9 [2,2–3,1] | 6,9 [6,4–7,0] | 5,8 [5,1–6,4] | 6,9 [6,4–7,0] | **7,0 [6,7–7,2]** | 3.414 [3.292–4.093] | 86 [60–88] |

**Röð B: venjulegur forgangur, útgáfa `afbf552`, kl. 02:34–02:37 UTC, álag ekki skráð**

| Leið | Beiðnir | JS flutt kB | Flutt alls kB | REST-köll | DCL | Hula lyft | Efni komið | Nothæf (gamla) | NOTHÆF | Löng verk ms |
|---|---|---|---|---|---|---|---|---|---|---|
| Þjónustuborð | 136 [129–139] | 3.262 | 6.148 [6.089–6.222] | 76 [69–76] | 2,6 [2,0–2,7] | 6,2 [5,2–6,5] | 2,7 [2,1–2,8] | 6,2 [5,2–6,5] | **10,5 [9,9–11,2]** | 2.809 [2.162–3.251] |
| Prófíll | 198 [194–199] | 3.263 | 6.299 [6.136–6.299] | 139 [135–140] | 2,3 [1,7–3,0] | 7,0 [3,0–7,2] | 3,5 [2,3–5,1] | 7,0 [3,0–7,2] | **8,5 [4,4–9,6]** | 3.441 [1.688–3.735] |
| Ársskoðun | 172 [172–173] | 3.262 | 6.226 [6.223–6.382] | 124 [124–125] | 3,2 [2,8–3,3] | 7,7 [6,3–9,4] | 6,7 [5,4–7,8] | 7,7 [6,3–9,4] | **8,1 [6,3–9,6]** | 4.449 [3.302–5.935] |

### 3.3 Sími 390 × 844, heftur (örgjörvi 2×, 10 Mb/s, 60 ms)

**Röð C2: hár forgangur, útgáfur `68a8204`, `7541b36`, `c769ce0`, kl. 03:00–03:06 UTC**

| Leið | Beiðnir | JS flutt kB | Flutt alls kB | REST-köll | DCL | Hula lyft | Efni komið | Nothæf (gamla) | NOTHÆF | Löng verk ms | Álag vélar % |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Þjónustuborð | 137 [134–137] | 3.265 | 6.127 [6.125–6.130] | 77 [74–77] | 6,4 [6,3–9,0] | 10,5 [9,1–16,8] | 6,5 [6,5–9,3] | 10,5 [9,1–16,8] | **18,9 [17,1–26,4]** | 6.073 [4.696–10.738] | 63 [47–98] |
| Prófíll | 200 [196–222] | 3.265 | 6.067 [6.062–6.460] | 140 [136–165] | 6,6 [5,9–7,9] | 10,7 [9,9–15,6] | 11,4 [8,2–56,9] | 15,6 [10,7–56,9] | **19,5 [12,1–64,9]** | 8.894 [5.584–11.091] | 86 [58–93] |
| Ársskoðun | 171 [171–198] | 3.265 | 6.228 [6.228–6.348] | 123 [123–150] | 7,6 [5,8–8,1] | 12,3 [8,3–13,8] | 18,1 [18,1–40,2] | 18,1 [18,1–40,2] | **19,2 [18,1–40,2]** | 12.117 [5.225–12.810] | 93 [44–96] |

Tvö frávik í röð C2:
- Prófíll, keyrsla 2 (álag vélar 86 %): efnið kom eftir 56,9 s og keyrslan náði ekki kyrrð innan 120 s þaksins. Í sömu keyrslu svöruðu tvö föll `504`: `/api/email-send` og `/api/kt-lookup`.
- Ársskoðun, keyrsla 1 (álag vélar 44 %, það lægsta í röðinni): efnið kom eftir 40,2 s. `app_settings` (633 kB) tók 15,1 s og `fyrirtaeki` (229 kB) var sótt á 28,5 s og tók 6,0 s.

Orsök hægu svaranna í þessum tveimur keyrslum er ÓMÆLD. Miðgildið þolir eitt frávik per leið.

**Röð C: venjulegur forgangur, útgáfur `afbf552` og `8d85914`, kl. 02:37–02:44 UTC, álag ekki skráð en vélin var fullnýtt**

| Leið | Beiðnir | JS flutt kB | Flutt alls kB | REST-köll | DCL | Hula lyft | Efni komið | Nothæf (gamla) | NOTHÆF | Löng verk ms |
|---|---|---|---|---|---|---|---|---|---|---|
| Þjónustuborð | 139 [137–148] | 3.258 | 6.124 [6.122–6.160] | 79 [77–88] | 10,0 [7,7–13,1] | 19,7 [17,8–27,9] | 11,2 [7,9–13,9] | 19,7 [17,8–27,9] | **31,6 [22,3–34,9]** | 14.726 [14.131–22.262] |
| Prófíll | 211 [202–215] | 3.258 | 6.255 [6.159–6.355] | 151 [141–152] | 10,0 [8,3–11,3] | 21,3 [19,2–23,9] | 17,0 [13,5–20,5] | 21,3 [19,2–23,9] | **25,4 [23,1–28,7]** | 15.894 [15.061–19.315] |
| Ársskoðun | 172 [171–187] | 3.259 | 6.220 [6.219–6.314] | 124 [123–139] | 8,7 [6,8–9,6] | 18,0 [17,4–19,9] | 18,4 [16,5–28,4] | 19,9 [18,0–28,4] | **20,1 [18,4–28,5]** | 14.159 [11.956–19.689] |

Raðir C og C2 mæla sama hlutinn og munar 12,7 s á Þjónustuborðinu (31,6 á móti 18,9 s). Aðferðin er sú sama; það sem skilur á milli er forgangur mæliferlisins, álagið á vélinni þá stundina og útgáfan. Heftu símatölurnar eru því óáreiðanlegastar í þessu skjali.

### 3.4 Hvað er í beiðnunum (miðgildi, röð A2, tölva)

| Leið | JS | CSS | Myndir | Letur | Gagnaköll alls | þar af Supabase REST | þar af `/api` |
|---|---|---|---|---|---|---|---|
| Þjónustuborð | 12 · 3.260 kB | 16 | 11 · 659 kB | 8 · 169 kB | 88 · 1.981 kB | 75 | 11 |
| Prófíll | 12 · 3.261 kB | 15 | 17 · 2.578 kB | 6 · 200 kB | 148 · 1.800 kB | 137 | 10 |
| Ársskoðun | 12 · 3.260 kB | 15 | 10 · 560 kB | 5 · 153 kB | 131 · 2.239 kB | 124 | 5 |

JS-skrárnar tólf (útgáfa `43297a5`): `_bundle-4` 1.333 kB · `_bundle-3` 1.133 · `_bundle-1` 512 · `_bundle-6` 89 · `_bundle-5` 50 · supabase-js af CDN 49 · `_bundle-2` 39 · `_bundle-0` 24 · `features.js` 19 · `scanner.js` 6 · `villuvakt.js` 4 · `365-vistun-utskolun.js` 2.

Á prófíl tölvunnar er ein mynd af gólfteikningu 1,7 MB af þessum 2.578 kB. Í símabreidd eru myndirnar 874 kB.

## 4. Hvað heldur notandanum bíðandi

Síðustu hleðslumerkin sem hverfa (hvenær, per keyrslu, röð A2 á tölvu):

| Leið | Síðasta merki | Hverfur eftir |
|---|---|---|
| Þjónustuborð | „Sæki tæki mánaðarins …“ í Yfirsýnarröndinni (`.yr-k .yr-n`) | 10,4 / 13,1 / 11,2 s |
| Þjónustuborð | „Sæki tölur…“ og „Sæki tölur beggja félaga…“ (sama rönd) | 7,1 / 9,4 / 7,2 s |
| Prófíll | „Hleð…“ í skjalahlutanum (`._dyg-section`) | 6,7 / 7,2 / 6,2 s |
| Prófíll | `aria-busy` á lykiltölum (`#p2-kpi`) og Samskiptum (`#p2-samsk`) | 7,2 / 6,8 s (sást í 2 keyrslum af 3) |
| Ársskoðun | ekkert merki eftir að raðirnar eru komnar | raðirnar sjálfar eru það síðasta |

Annað sem mælingin sýnir:
- **`app_settings` er 632–657 kB** í einu REST-svari á hverri kaldhleðslu, á öllum leiðum.
- **Þjónustuborð:** 3,2 s líða frá því efnið er teiknað (3,1 s) þar til hulan lyftist (6,3 s). 74 af 75 REST-köllum eru farin áður en borðið er nothæft.
- **Prófíll:** 64 REST-köll eru farin þegar hulan lyftist en 128 þegar hleðslumerkin eru horfin. Helmingur kallanna kemur eftir að prófíllinn sést.
- **Ársskoðun:** 109 af 124 REST-köllum eru farin áður en sýnin er nothæf. Löng verk á aðalþræði eru mest hér, 4,9 s.

## 5. Samanburður við eldri mælingar

Eldri tölur eru úr haus `tools/maelingar/kaldhledsla.cjs` (16. og 17.12.2026), `docs/MINNISBOK.md` (30.09.2026), agentskrá hraða (24.12.2026) og nótu á verkinu (25.12.2026). Þær voru mældar með „vönum“ vafra (þrjú `localStorage`-flögg sett fyrirfram), prófíll á öðru félagi og sími 412 × 915. Mælingin í dag notar tóman vafra, félag 1404 og 390 × 844, og vélin var undir álagi. Tímarnir eru því **ekki sambærilegir einn á móti einum**; stærðir og fjöldi eru það.

| Mælikvarði | Eldra | Í dag |
|---|---|---|
| JS á vír | 3,0 MB í 12 beiðnum (16.12) · 3,13 MB (24.12) | 3.258–3.265 kB = 3,19 MB í 12 beiðnum |
| JS óþjappað | 11,1 MB (16.12) | 11.978–12.001 kB = 11,7 MB |
| Stærstu búntin | `_bundle-4` 1,28 MB · `_bundle-3` 1,14 · `_bundle-1` 0,51 (24.12) | 1,30 · 1,11 · 0,50 MB (1.333 · 1.133 · 512 kB) |
| Script-merki með `src` í `index.html` | 575, þar af 533 úr `js/patches` (16.12) | 617, þar af 573 úr `js/patches` (talið með grep í `68a8204b`) |
| Beiðnir við ræsingu | 134, þar af 126 á Supabase (30.09) | Þjónustuborð 136, þar af 75 Supabase REST |
| DCL, tölva | 2,6 s, svo 0,8–1,7 s eftir lagfæringu (30.09) | 2,7–3,0 s (álag 78–100 %) |
| Forsíða, tölva, nothæf (gamla) | 4,7 s (16.12) · 4,3–5,4 s (17.12) | `/#bord`, tómur vafri: 6,1–6,3 s. `/` með vönum vafra: 6,1 s, **ein keyrsla**, lendir á Sölu |
| Prófíll, tölva, nothæf (gamla) | 4,3 s (16.12) · 2,8 s (17.12), annað félag | Fallkall, tómur vafri: 5,8–6,6 s. `/#company/1404` með vönum vafra: 3,3 s, **ein keyrsla** |
| Ársskoðun, tölva, nothæf (gamla) | 6,0 s (16.12) · 5,3 s, svo 4,3–4,7 s (17.12) | 7,6–7,8 s, tómur vafri. Vanur vafri: ÓMÆLT |
| Ársskoðun, REST-köll fram að nothæfu (gamla) | 113–116, svo 96–104 (17.12) | 97–109 |
| Sími heftur, nothæf (gamla) | forsíða 9,9 · prófíll 10,2 · ársskoðun 10,6 s (16.12) · forsíða 13,9–14,4 s (17.12) | 10,5 · 15,6 · 18,1 s (röð C2) og 19,7 · 21,3 · 19,9 s (röð C) |
| Bil milli efnis og hulu á forsíðu | „efnið eftir 4 s en hulan lyftist við 7 s“ (25.12) | efnið 3,1 s, hulan 6,3 s: bilið er 3,2 s |

MB í dálkinum „Í dag“ er 1024 kB. Eldri MB-tölurnar eru handskrifaðar í heimildunum og einingin þar (1000 eða 1024) er ekki staðfest.

Það sem stendur óháð álagi: JS-ið hefur þyngst um 0,2 MB á vír og 0,6 MB óþjappað síðan 16.12, og `js/patches`-skriftum hefur fjölgað um 40 á 14 dögum. Hvort tímarnir hafa versnað síðan 17.12 er **ÓMÆLT**: samanburðarröðin (vanur vafri, sömu leiðir) náði aðeins einni keyrslu á tveimur leiðum áður en hætt var.

## 6. Hve mikið af JS-inu keyrir

Mælt með nákvæmri blokkaþekju V8 (`Profiler.startPreciseCoverage`, `detailed`), ein keyrsla per leið. Hver stafur í lifandi búnti er eignaður upprunaskrá sinni með sourcemap vefsins. Þyngd á vír per skrá er **áætluð**: Brotli-þjöppun á bút skrárinnar í búntinu, kvörðuð svo að summan í hverju búnti jafngildi mældu flutningsstærðinni.

| | Þjónustuborð | Prófíll | Ársskoðun |
|---|---|---|---|
| Tölva (útgáfa `1f8e634`), hlutfall JS-stafa sem keyrði | 25,0 % | 27,4 % | 25,6 % |
| Sími 390 × 844 (útgáfa `68a8204`) | 24,9 % | 27,1 % | 25,5 % |

Af 12,04 milljón stöfum í eigin JS-i vefsins (608 skrár, þar af 559 úr `js/patches`, 3.212 kB á vír):

| Hópur `js/patches`-skráa | Skrár | Á vír | Hlutfall af JS |
|---|---|---|---|
| Keyra 5 % eða minna á öllum þremur leiðum | 67 | 600 kB | 19 % |
| Keyra 10 % eða minna á öllum þremur leiðum | 147 | 1.090 kB | 34 % |
| Keyra 20 % eða minna á öllum þremur leiðum | 211 | 1.435 kB | 45 % |

Þau fáu prósent sem keyra í „sofandi“ skrá eru ræsikóðinn hennar: hún skráir sig, hengir hlustara og vefur `App.switchView`. Það er þessi ræsikóði sem ræður áhættunni við frestun (kafli 8).

## 7. Tíu þyngstu skrárnar sem eiga heima á einni leið

Valdar þannig: skráin á eina sýn eða einn glugga, og hlutfallið sem keyrir er það sama á öllum þremur mældu leiðunum (eða lágt alls staðar nema á eigin leið). Raðað eftir þyngd á vír. Sönnunin er `grep` í vinnutrénu á `68a8204b`; „aðrar skrár“ merkir skrár undir `js/` aðrar en skráin sjálf.

| # | Skrá | Á diski | Á vír (áætlað) | Keyrir (borð / prófíll / ársskoðun) | Á heima á | Sönnun (grep) |
|---|---|---|---|---|---|---|
| 1 | `383-teikning-hreinsa-3d.js` | 573 kB | 92,6 kB | 3 / 3 / 3 % | Teikningaglugginn `#modal-floorplan` (línur 4165, 5267) | Flytur út `TeiknBord` (notað í 23 öðrum skrám, allar í teikningafjölskyldunni, flestar varðar með `window.TeiknBord &&`), `Teikn3D` (451), `TeiknSia3d` (478), `TeiknHjolAdgerd` (445), `TeiknTurboPaint` (384, 564). Vefur ekki `App.switchView`. Við ræsingu: 1 `MutationObserver`, 3 `setInterval`, 9 hlustarar á glugga eða skjal. |
| 2 | `153-arsskodun.js` | 441 kB | 52,0 kB | 3 / 3 / **40** % | Sýnin `view-arsskodun` (lína 49) | `Arsskodun` kemur fyrir í 31 annarri skrá. Vefur `App.switchView` (lína 1481). Vörðuð leið 153/187 (`docs/ORYGGISNET.md`). |
| 3 | `166-krofu-yfirlit.js` | 327 kB | 45,8 kB | 13 / 13 / 13 % | Sýnin `view-krofu-yfirlit` (lína 280) | Vefur `App.switchView` (lína 556). Flytur líka út sameiginlega hjálpara: `SlokkViewMode` (219, 262, 320, 331, 332, 396), `SlokkIsPhoneDevice` (mobilenav, 331), `SalaNyjan` (167), og `KrofuYfirlit.sendaIReit` sem salan kallar á (`js/pos.js:1982`, `121-pickup-checkout.js:2054`). |
| 4 | `175-rekstrarfelog.js` | 294 kB | 38,6 kB | 8 / 8 / 8 % | Sýnin `view-rekstrarfelog` (71 tilvísun í skránni) | Vefur `App.switchView` (lína 3867), 3 `setInterval`. Flytur út `RekstrarfelagData` (184, 298), `ArsTaekiTala` (185), `RekfAfslattur` (578), `__rfOpna` (298). |
| 5 | `274-brunakerfi-fyrirtaeki.js` | 205 kB | 29,8 kB | 1 / 1 / 1 % | Vinnusíða brunakerfa, opnuð sem yfirlag | `BrunakerfiFyrirtaeki.open` kallað úr `199-doc-year-grid.js:2257` (varið), `388-brunakerfi-skra.js:286` (varið), `386-slokkvikerfi-skyrsla.js:928` (óvarið); líka notað í 494, 546, 548 (að hluta óvarið: `const BF = window.BrunakerfiFyrirtaeki`). Vefur ekki `App.switchView`. |
| 6 | `369-krofu-vinnugluggi.js` | 136 kB | 28,3 kB | 6 / 6 / 6 % | Kröfu-vinnuglugginn | `KrofuVinnugluggi` notað í 368 (eining 22 á borðinu), 508 og `521-gatt.js:63`, sem bíður þegar eftir fallinu (`bida(() => window.KrofuVinnugluggi && …)`). |
| 7 | `273-brunakerfi-skyrsla.js` | 176 kB | 27,4 kB | 7 / 7 / 7 % | Brunakerfisskýrslan | `BrunakerfiSkyrsla` notað í 11 öðrum skrám (274 sautján sinnum). `BrunakerfiVerd` lesið óvarið (`const V = window.BrunakerfiVerd`) í 274, 291 og 388. |
| 8 | `553-kerfisskodun-app.js` | 148 kB | 27,2 kB | 5 / 5 / 5 % | Sýnin `view-kerfisskodun` (lína 17) | `KerfisskodunApp` kemur fyrir í **engri** annarri skrá. Vefur `App.switchView` (lína 2175), hlustar á `hashchange`. |
| 9 | `190-thjonustu-verkstaedi.js` | 166 kB | 22,3 kB | 5 / 5 / 5 % | Sýnin `view-thjonustu-verkstaedi` (lína 23) | `ThjonustuVerkstaedi` notað í 228 og 476, bæði varin. Vefur `App.switchView` (lína 1995). |
| 10 | `487-hunter.js` | 110 kB | 21,2 kB | 7 / 7 / 7 % | Sýnin `view-hunter` (lína 18) | Aðrar skrár nefna aðeins leiðarheitið: `218-url-routing.js:73` (leiðakort), `493-agentanet-tengill.js:30` (takki með `data-view="hunter"`), `556-yfirsyn-log.js:612` (heiti á spjaldi). Vefur `App.switchView` (lína 1051). |

Samtals: **385 kB á vír, 12,0 % af JS-inu** (1,59 milljón stafir, 13,2 %). Sama hlutfall keyrir í símabreidd og á tölvu í öllum tíu.

**Þyngri skrár sem komust ekki á listann**, því þær keyra á fleiri en einni leið:

| Skrá | Á vír | Keyrir (borð / prófíll / ársskoðun) | Hvers vegna ekki |
|---|---|---|---|
| `368-thjonustubord5.js` | 94,3 kB | 35 / 26 / 26 % | Þyngsta skráin. Fjórðungur hennar keyrir á leiðum sem sýna ekki borðið. `Bord368` er notað í 17 öðrum skrám, `Thjonustubord5` í 10, `Samthykkja` í 9. Hvað keyrir þar er ÓMÆLT. |
| `451-greining-fasteignar.js` | 61,9 kB | 22 / 22 / 22 % | Keyrir jafnt alls staðar. |
| `262-page-editor.js` | 37,5 kB | 48 / 48 / 48 % | Hönnunartól þvert á síður, notað í 7 öðrum skrám. |
| `500-profill-i.js` | 29,9 kB | 43 / 72 / 43 % | Prófíllinn, en 43 % keyrir líka annars staðar. |
| `219-bilstjori.js` | 28,1 kB | 37 / 37 / 37 % | Keyrir jafnt alls staðar. |
| `199-doc-year-grid.js` | 24,9 kB | 16 / 38 / 16 % | Prófíll, en 16 % annars staðar. |

## 8. Tillaga að röð frestunar

Raðað eftir því hve mikið fæst miðað við áhættu. Ávinningurinn er þyngdin á vír; **tímaávinningur er ÓMÆLDUR** (þarf A/B á smíð). Til viðmiðunar er 385 kB um 0,3 s í niðurhali á 10 Mb/s (reiknað, ekki mælt).

| Röð | Skrá | Ávinningur | Áhætta | Hvers vegna |
|---|---|---|---|---|
| 1 | `553-kerfisskodun-app.js` | 27,2 kB | Lág | Enginn annar kallar í hana. Nægir að leiðin `kerfisskodun` hlaði skránni áður en sýnin opnast. Góð fyrsta tilraun til að smíða hleðsluaðferðina. |
| 2 | `487-hunter.js` | 21,2 kB | Lág | Aðrir nefna aðeins leiðarheitið. Sama aðferð og í 1. |
| 3 | `190-thjonustu-verkstaedi.js` | 22,3 kB | Lág til miðlungs | Tveir kallarar, báðir varðir. |
| 4 | `274-brunakerfi-fyrirtaeki.js` + `273-brunakerfi-skyrsla.js` saman | 57,2 kB | Miðlungs | 274 kallar 17 sinnum í 273, svo þær fara saman. Þrír óvarðir kallarar (386, 494/546/548, og `BrunakerfiVerd` í 291 og 388) þurfa að bíða eftir hleðslu. `291-brunakerfi-reikningur.js` les `BrunakerfiVerd`: breytingin snertir verð á reikningi og þarf óháðan yfirlestur. |
| 5 | `383-teikning-hreinsa-3d.js` með teikningafjölskyldunni | 92,6 kB ein; 13 skrár með heiti sem byrjar á `teikn` (383 meðtalin) og keyra 10 % eða minna vega 170 kB (5,3 % af JS) | Miðlungs til há | Mesti ávinningurinn. Skráin er miðja 23 skráa og hengir 3 `setInterval` og 9 hlustara við ræsingu. Verður að fara sem ein heild sem hleðst þegar teikningaglugginn opnast, ekki ein og sér. |
| 6 | `369-krofu-vinnugluggi.js` | 28,3 kB | Miðlungs | `521-gatt` bíður þegar eftir henni; 368 og 508 þurfa sömu bið. Þetta er kröfuglugginn: peningaleið, þarf óháðan yfirlestur. |
| 7 | `175-rekstrarfelog.js` | 38,6 kB | Miðlungs til há | `RekfAfslattur` (afsláttur) og `ArsTaekiTala` eru notuð utan sýnarinnar. Þau þarf að kljúfa frá fyrst. |
| 8 | `153-arsskodun.js` | 52,0 kB, aðeins á öðrum leiðum en Ársskoðun | Há | 31 skrá vísar í `Arsskodun` og leiðin er vörðuð (153/187). Fer um `netvordur`. |
| 9 | `166-krofu-yfirlit.js` | 45,8 kB | Hæst | Ber hjálpara sem sex aðrar skrár nota, og `sendaIReit` sem sendir sölu í kröfu. Fyrst þarf að færa hjálparana í eigin skrá; fyrr er frestun ekki örugg. |

Þrennt vegur þyngra en skrárnar tíu, miðað við mælinguna:
1. **Bilið milli efnis og hulu á Þjónustuborðinu (3,2 s)** og Yfirsýnarröndin sem lýkur ekki fyrr en eftir 10–13 s. Þar bíður notandinn lengst.
2. **`app_settings` (632–657 kB)** á hverri kaldhleðslu á öllum leiðum.
3. **Hópurinn 147 skrár (1.090 kB)** sem keyrir 10 % eða minna. Sama hleðsluaðferð og í skrefi 1 nær til hans, ein fjölskylda í einu.

## 9. ÓMÆLT og hvers vegna

| Hvað | Hvers vegna |
|---|---|
| Tímar á kyrri vél | Vélin var við 44–100 % álag frá annarri vinnu allan tímann. Allar tímatölur eru mældar undir álagi. |
| Raunverulegur sími (S26) | Aðeins eftirlíking í hausalausum vafra á tölvu. |
| Sýn Agnars sjálfs (Stjórnstöð) | Mælt sem lotuaðgangurinn uid 10. Kaka fyrir uid 1 er aldrei myntuð. |
| Samanburðarröð (vanur vafri, `/` og `/#company/1404`) | Náði einni keyrslu per leið áður en hætt var: `/` 6,1 s (nothæf gamla), 246 beiðnir, 67 REST, álag 56 %; `/#company/1404` 3,3 s, 193 beiðnir, 131 REST, álag 73 %. Ekki miðgildi. Ársskoðun og sími: ekkert. |
| Fullur Chromium í nýja hausalausa hamnum (`RAS=chromium`) | Ræsing brást sex sinnum (`browserType.launch: spawn UNKNOWN`). Sá kostur í tólinu er því óprófaður. |
| Vafri með glugga | Ekki keyrður. |
| Hvað keyrir af 368, 451, 500, 219, 166 og 262 á framandi leiðum | Sundurliðunin var ekki keyrð. |
| Tímaávinningur af frestun | Krefst smíðar með og án skránna. Engin slík smíð gerð. |
| Örgjörvi hægður 4× | Ekki keyrt. |
| Heit hleðsla (skyndiminni fullt) | Utan verksins. |
| LCP, CLS, INP | Aðeins FCP var skráð: 1,0–1,9 s á tölvu, 1,0–1,6 s í símabreidd (miðgildi per leið, óheftar raðir). |
| Kostnaður við að stöðva skrif í vafranum | Ekki einangraður frá mælingunni. |
| Orsök `504` og hægra svara í tveimur keyrslum í röð C2 | Ekki rakin. |
| Munurinn á 573 skriftum í `index.html` og 559 `js/patches`-skrám sem fundust í lifandi búntunum | Ekki rakinn. |
| Þekja: miðgildi | Ein keyrsla per leið og tæki. Tölva og sími gáfu sama hlutfall innan 0,3 prósentustiga. |

## 10. Endurtaka mælinguna

Kakan fer í umhverfisbreytu í sama skipanakalli, aldrei í skrá. `OUT` verður að vera utan repósins: úttakið ber slóðir úr lifandi gögnum.

```bash
# tímar og beiðnir: 3 keyrslur per leið, tölva
HUB_USER=<kaka> OUT=<mappa utan repós> RUNS=3 TAEKI=desktop PRIO=high \
  NODE_PATH=<mappa með playwright>/node_modules node tools/maelingar/kaldhledsla-leidir.cjs

# sími óheftur / heftur
HUB_USER=<kaka> OUT=<…> RUNS=3 TAEKI=phone PRIO=high node tools/maelingar/kaldhledsla-leidir.cjs
HUB_USER=<kaka> OUT=<…> RUNS=3 TAEKI=phone CPU=2 NET=1 PRIO=high node tools/maelingar/kaldhledsla-leidir.cjs

# samanburður við 16./17.12: vanur vafri, sömu leiðir og eldra tólið
HUB_USER=<kaka> OUT=<…> RUNS=3 ROUTES=forsida,profill-hash,arsskodun STADA=vanur TAEKI=desktop PRIO=high \
  node tools/maelingar/kaldhledsla-leidir.cjs

# þekja per skrá og leið
HUB_USER=<kaka> OUT=<…> TAEKI=desktop node tools/maelingar/thekja-leida.cjs
```

Áður en tímum er trúað: lestu dálkinn „álag vélar“ í úttakinu. Yfir 50 % eru tímarnir efri mörk, ekki mæling á vefnum. Einn vafri í einu.
