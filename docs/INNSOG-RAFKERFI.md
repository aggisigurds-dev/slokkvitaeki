# Innsogs-rafkerfið — hvernig öll innsog tengjast saman

Mælt og skráð 21.12.2026 (beiðni #207–#211), eftir kóðalestur í BÁÐUM repóum
(`brunaholf` + `slokkvitaeki`), ekki ágiskun. Þetta er "as-built" kort yfir
hvaðan gögn koma, hvaða takki sækir þau, og hvaða töflu þau lenda í — sama
regla og `RAFKERFI.md` notar fyrir Ársskoðun-vírana, bara fyrir
innsogslagið (Stólpi · Teya · Payday · Ajour · banki · Redder · Tímavera ·
póstur).

Uppfært næst þegar nýtt innsog bætist við eða gamalt breytist — ekki
endurmælt í hverri lotu.

---

## 0. Orðabók (sama og RAFKERFI kafli 0)

- **Heimild** — ytra kerfið sjálft (Stólpi, Payday, Ajour, Office365, Teya-posi).
- **Sækja-hnappur** — UI-stýring sem ræsir sókn handvirkt.
- **Vír** — API-leiðin + taflan sem verður fyrir vikið.
- **Spegill** — taflan í Supabase sem geymir afrit af heimildinni (t.d. `payday_invoices_slokk`).
- **Sameinaða lagið** — `_bok-hragogn.js` / `/api/bok-hragogn` (brunaholf): les beint úr spegiltöflunum, flokkar `uppruni`+`telst`+`pdf_url`. ÞETTA er staðurinn sem Agnar átti við með „sama innsogið" (beiðni #210/#206).

---

## 1. Yfirlitstafla — allar 35 lindir

| Heimild | Sækja-hnappur(ar) | Skrifar í | Sjálfvirkt líka? | Staða |
|---|---|---|---|---|
| **Tímavera** | ↻ Samstilla (×3 staðir), Djúp-samstilling | `timavera_entries` | Nei, aðeins handvirkt | ✅ í lagi |
| **Stólpi** | Ekkert — Stólpi er hætt kerfi | `stolpi_reikningar` (sögulegt) | — | ✅ staðfest (Agnar 21.12.2026): ekkert innsog að vera til |
| **Payday (Brunahólf)** | ↻ Samstilla Payday | `invoices` | Já, cron 07/15 | ✅ í lagi |
| **Payday (Slökkvitæki)** | 🔄 Athuga greiðslur | `solur.paid_at` + `payday_invoices_slokk` | Já, `payday-sync-cron` 10:00 | ✅ í lagi (lagað 11.09.2026) |
| **Ajour** | ↻ Samstilla Ajour | `ajour_registrations` | Nei, þarf brúartölvu | ✅ með fyrirvara (sjá kafla 4) |
| **Banki — Landsbanki/Brunahólf** | Flytja inn yfirlit | `bok_bankafaerslur` | Nei, viljandi handvirkt | ✅ í lagi (sjá kafla 5 um „stopp") |
| **Banki — Íslandsbanki/Slökkvitæki** | Flytja inn yfirlit | sama tafla | Nei, viljandi handvirkt | ✅ í lagi |
| **Redder** | ↻ Samstilla, 🔍 Lesa úr Drive | `redder_invoices` | Já, 3× daglega | ✅ í lagi |
| **Teya** | 🔄 Sækja (×2 síður), Uppfæra, Flytja inn, Para | `bok_posafaerslur` | Já, daglega 13:30 | ✅ í lagi (sjá kafla 6 um ósamræmi) |
| **Póstur — eldklar@/bokhald@eldklar** | ↻ handvirkt (×3 staðir) | `email_digest` | Já, cron 2 klst | ✅ í lagi |
| **Póstur — Office365 (3 hólf)** | **Enginn cloud-hnappur** — aðeins luna-bridge | `email_digest` | Já, borðtölva 15 mín | ⚠️ háð borðtölvu, sjá kafla 7 |
| **brunaholfehf@gmail.com** | — | — | — | ✅ viljandi sleppt (Agnar 20.11.2026) |

---

## 2. Sameinaða lagið — af hverju tveir hnappar geta verið réttir

`_bok-hragogn.js` (brunaholf) les BEINT úr spegiltöflunum að ofan
(`stolpi_reikningar`, `bok_posafaerslur`, `invoices`, `payday_invoices_slokk`,
`bok_bankafaerslur`) og flokkar sameiginlega (`uppruni`, `telst`, `pdf_url`).

Þess vegna er „Hrátt Stólpi" (Hreyfingarlisti, slokkvitaeki) og „Bókhald →
Hrágögn" (brunaholf) EKKI tvær útgáfur af sannleikanum — sami gagnagrunnur,
tvö viðmót. Nýtt viðmót sem vill sýna þessi gögn á að LESA sömu
spegiltöfluna, ekki finna upp nýja.

**Regla fyrir framtíðarviðbætur:** fylgdu `tafla=`-mynstri `_bok-hragogn.js`
(sjá `.design/innsog-stolpi-teya-payday/INFORMATION_ARCHITECTURE.md`).

---

## 3. Stólpi — ekkert innsog, og á ekki að vera

**Staðfest af Agnari 21.12.2026: „Stólpi er ekkert innsog, við erum hætt
með það kerfi."** `stolpi_reikningar` er því EKKI ein spegiltafla sem
innsog heldur ferskri — hún er söguleg skrá, lokuð síðan skiptin urðu
(miðjan maí 2026). Engin endurtekin innsogsleið fannst og á ekki að finnast
(`stolpi-hratt.cjs`, `bokhald-stolpi.cjs`, `_tekjulidir-stolpi.cjs` eru
réttilega GET-only lesendur). Ef einhver Stólpi-„Sækja"-hnappur birtist
síðar er það villa, ekki vöntun.

## 4. Ajour — þarf lifandi brúartölvu

`↻ Samstilla Ajour` fer um `automation_triggers` á borðtölvu (100 sek þak),
annars Drive-varaleið. „Uppfæra gögn úr Drive" (NLSH) er **vísvitandi
villandi** — sýnir „lokið" jafnvel þótt ekkert nýtt komi, því hún les
aðeins nýjustu Drive-skrá (staðfest í kóðaathugasemd `index.html:20071`).

## 5. Bankarnir — „stopp" þýðir ekki bilun

Jarvis-mælaborðið (Gagnastaða) merkir Landsbankann (17 d) og Íslandsbanka
(13 d) rautt/„stopp". Ástæðan: `statusFor()` í `data-sources-status.js`
notar SAMA 7-daga-þröskuld á allar lindir, óháð því hvort þær eiga að vera
sjálfvirkar. Bankayfirlit er VILJANDI handvirkt (enginn API-aðgangur að
bönkunum), svo 17 dagar þýðir bara „enginn hefur sett inn nýtt yfirlit
síðan þá" — ekki að leiðslan sé biluð. Ef Agnar vill annan þröskuld fyrir
handvirkar heimildir er það `data-sources-status.js`-breyting, ekki
bilanagreining.

## 6. Teya — tvöfaldur aðgangur að sömu aðgerð

`🔄 Sækja Teya` er á TVEIMUR síðum (Bókhald í brunaholf, Hreyfingarlisti í
slokkvitaeki) sem báðar kalla á sama ytri webhook. Brunaholf krefst Admin,
slokkvitaeki hleypir hvaða innskráðum starfsmanni sem er í gegn. Ekki
hættulegt (webhookið hreyfir enga peninga), en ósamræmi vert að vita af ef
aðgangsstýringin er hert síðar. `teya_faerslur`-taflan er staðfest ÓNOTUÐ —
raunheimildin er `bok_posafaerslur`, bæði í kóðanum og í Jarvis-mælaborðinu.

## 7. Office365-pósthólfin — eina ósjálfvirka leiðin

Brunaholf@, bokhald@brunaholf og slokkvitaeki@brunaholf.is fara EINGÖNGU um
`luna-bridge/bridge.js` sem keyrir á einni nafngreindri borðtölvu (Task
Scheduler, 15 mín). Skýjaleiðin er smíðuð en ekki virk (`ms-ingest.js` +
`ms-ingest-background.js` í brunaholf, Microsoft Graph): beðið eftir MS_*-umhverfisbreytunum og Agnari (Charlize C#2801). Slökkvist sú tölva stoppar þessi þrjú
hólf þar til hún kveikir aftur eða einhver ýtir á neyðarhnappinn á
Kerfisheilsu (`📧 Keyra póst-brúna`, `/api/vel-skipun`, ≤30 mín svartími).

---

## Heimildaskrá (skrár sem voru lesnar)

`brunaholf/{js/bokhald.js, js/hub-sync-buttons.js, js/tabs/bakendi.js,
js/bokhald-banki.js, js/bokhald-hragogn.js, index.html,
netlify/functions/{bok-teya,bok-banki,_bok-hragogn,gmail-ingest,
gmail-ingest-background,data-sources-status,landsbanki-ingest-drive,
redder-read,timavera-pull,payday-pull}.js}` og
`slokkvitaeki/{js/patches/{166-krofu-yfirlit,167-hreyfingarlisti,
372-payday-spegill,420-stjornstod-samstilling,448-tolvupostar,
556-yfirsyn-log}.js, netlify/functions/{teya-pickup,payday-pull-slokk,
payday-sync-cron,payday-sync-paid,stolpi-hratt,bokhald-stolpi,
kerfisyfirlit}.cjs}`.
