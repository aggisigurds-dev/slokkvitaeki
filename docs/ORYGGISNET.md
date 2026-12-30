# Öryggisnetið — the Slökkvitæki safety net

> **Agnar's metaphor (read this first):** the safety system is one long power
> cable running through the whole building with 100 things wired to it. You
> **cannot cut the main line** without reconnecting it properly *and* running a
> begin‑to‑end test that it still holds. New features plug **into** the cable —
> they never bypass it.
>
> This file is the map of that cable and the rules that keep it whole.
> **Read it before changing any guarded path. Run `node tools/audit-all.cjs`
> before every push.**

> **10.11.2026 — pre-push hookurinn er AFVIRKJAÐUR að ósk Agnars** (`exit 0` efst í `.githooks/pre-push`). Hann keyrði alla 80
> verðina (gagnaverði líka) við hverja ýtingu og stöðvaði birtingu á rekstrargögnum sem koma kóðanum ekki við. Verðirnir sjálfir eru
> óbreyttir: keyrðu `node tools/audit-all.cjs` handvirkt á vörðuðum leiðum og segðu frá því sem er rautt; `audit.yml` (GitHub Actions)
> keyrir þá eftir á. Ekki kveikja á hooknum aftur nema Agnar biðji um það.

The app is ~280 runtime patches with no framework and (historically) no tests,
which is why "fix one thing, two break." This net is the fix for *that*: make
failures impossible to ship silently, and make every guarantee testable in one
command. Extend it — never route around it.

---

## The three layers

1. **Guards** — code at a choke point that blocks the *bad outcome*. Guards live
   on the **OUT / review side, never on save** (`ALLTAF LEYFA VISTUN` — drafts
   must always persist). A guard blocks a blank invoice from *sending*, never
   from being *saved*.
2. **Registry** — `window.logProblem(kind, detail)` records every problem the
   instant it happens into Supabase `app_problems`. Nothing fails silently.
3. **Audits** — `tools/audit-*.cjs` prove the data invariants still hold. One
   runner, `tools/audit-all.cjs`, is the **begin‑to‑end test**.

Above them: the **scheduled sweep** (a Routine, 3×/day) reads the registry +
automation health and pings Agnar *only* when something needs him.

```
  user action ─▶ [ GUARD ] ─▶ safe outcome
                    │ blocked?
                    ▼
              window.logProblem ─▶ app_problems ─▶ 3×/day sweep ─▶ Agnar (only if needed)
                                        ▲
  tools/audit-all.cjs ── proves the invariants still hold ── run before every push
```

---

## What is bulletproofed today (2026‑08‑20)

| Protected outcome | Guard (code) | Registry signal | Audit |
|---|---|---|---|
| **No blank / 0‑kr invoice can be emailed to a customer** | `233` `buildInvoiceBlob` throws on empty lines; `254` `compose` refuses to send a missing/empty attachment | `blank_invoice_source`, `blank_invoice_blocked`, `send_failed` | `audit-invoice-guard.cjs` |
| **Nýja útlit reikningsins (Skjalasnið, 30.12.2026) breytir aldrei tölu og stöðvar aldrei reikning** | `233` `buildInvoiceBlob`: gamli teiknarinn keyrir ALLTAF til enda og er heimild nýja skjalsins um hvern streng (`hlera` → `likan`, kastar á óvæntri röð); nýja PDF-ið fer aðeins út sé það 1 KB–3 MB og teiknað innan 45 sek., annars gamla PDF-ið. `10` `nyttSkjal`: `stemmir` ber nýja gluggaskjalið við það gamla (hver textabútur, hver tala jafn oft, engin ný tala) áður en það er sýnt. Neyðarrofi: `app_settings.skjalasnid.gamalt = true`. Dagsetningin í pillu haussins er birt `dd.mm.áááá` af 604 eftir samanburðinn; reiturinn „Dagsetning:“ er óbreyttur | `skjalasnid_pdf_brast`, `skjalasnid_smidi_brast` (tegund og lengd fráviks, **aldrei texti af reikningnum**), `skjalasnid_letur_brast` (skjöl fara út í kerfisletri) | `audit-skjalasnid-reikningur.cjs` (keyrir `test/skjalasnid-reikningur.test.cjs`, reit fyrir reit, og `test/skjalasnid.test.cjs`) |
| **A Drive/URL-hosted invoice is sendable — and never sent empty** | `254` `_okAtts` telur `content`(>256) **/ `driveId` / `url`** gild; `gmail-send` neitar (422 `ATTACHMENTS_FAILED`) leysist umbeðið viðhengi ekki | `blank_invoice_blocked`, `send_failed` | `audit-attachment-forms.cjs` |
| **An entered kennitala is never dropped to `999999‑9999`** | `121` saves `customer_kt` on both save paths; `js/pos.js` extracts a kt typed into the name field | *(kt signals to come)* | `audit-kt-trap.cjs` |
| **POS fastur afsláttur skilar sér í körfuna** | `lookupKt` sækir kt **með og án** bandstriks (sama `.or` og checkout); 114 skrifar `discount_pct` strax; `pickBest` heldur pönnuðum `co_id` | — | `audit-pos-kt-discount.cjs` |
| **Úttekt fer aldrei út án hópafsláttar — og breyting á fyrirtæki skrifar ekki tómt yfir gögn** | `129` `loadTierFor` sækir `discount_tier_id` beint ef röðin í `Companies.list` er mjó, geymir aldrei villu í skyndiminni og sýnir gráa línu (1 reitur — `165` sleppir) ef hópurinn næst ekki; `431` telur mjóan lista ekki fullan (≥90 % raða með `discount_tier_id`+`status`); `14` sækir ferska röð, sendir ekki óþekkta óbreytta reiti og virkjar Vista við hverja opnun; `00-legacy` Breyta-glugginn sendir aðeins breytta reiti; `rest-samnyting` svarar `select('*')` aðeins úr minni ef röðin er breið; `431` breikkar mjóan lista einu sinni í bakgrunni; `157` ⚑ og sameining lesa raðir ferskar | `uttekt_tier_saekja_brast`, `breyta_fyrirtaeki_ferskt_brast` | `audit-uttekt-afslattarhopur.cjs` (vm, CI) + `audit-uttekt-afslattarhopur-gogn.cjs` |
| **POS search doesn't silently drop customers past 1000 rows** — og engin fyrirspurn biður um fleiri en 1000 í einu kalli (14.09.2026) | `DB.fetchAll` með einkvæmri röðun á stórum töflum; fastur `.range(a,b)` > 1000 og `.limit(N>1000)` eru RAUÐ án grunnlínu | — | `audit-pagination.cjs` (+ `audit-rodafjoldi.cjs` mælir töflur við þakið) |
| **Verkbeiðni fær aðeins kanónískt stöðugildi — og „Til reiknings" telur ekki verk á lokinni sölu** (10.09.2026) | `01` skrifar `ready` / `inprogress` / `collected`, ekki birtingartexta; „🛒 Selja" fer í Sölu; „✓ Skrá reikning" (`Greitt`) fjarlægt; `sottOgOreiknad` sleppir verkum sem bera númer sölu með `status=final` | — | `audit-verk-stada.cjs` |
| **Stjórnstöð sýnir aldrei lestrarvillu sem 0** (10.09.2026) | `61` `tala()` / `VILLA`: spjald sem náði ekki að lesa sýnir „?" (Lág-birgðir var 400 við hverja hleðslu og sagði „0 · Allt í lagi") | — | *enginn vörður enn* |
| **Per‑line discount + credit notes bill Payday correctly** | `payday-push.cjs` per‑line gate + credit `discount_pct=0` strip | `send_failed` (token) | *verified vs 697 live sales; audit TODO* |
| **GET cannot mark invoices paid or upsert the Payday mirror** | `payday-sync-paid` / `payday-pull-slokk`: GET is always dry; POST is the only commit (cron + Kröfu 🔄) | — | `audit-payday-get.cjs` |
| **Tæki í notkun eru allt NEMA `urelt` — aldrei bara `active`** | `uttaeki.status` ber fjögur gildi (active 4891 · urelt 482 · „Í lagi“ 154 · ok 74). Tuttugu og tveimur kóðastöðum sem síuðu á `active` einu var breytt 01.09.2026 — sex fyrirspurnum server-megin (`153`, `15`×2, `177`, `00-legacy`, `audit-fk-join`) og sextán samanburðum JS-megin á `DB.cache.units`. Þeir földu 228 tæki á 17 fyrirtækjum og létu 14 þeirra líta út fyrir að vera ALVEG TÓM (Bríetartún 48, Dalbrekka 48, Dra ehf 37). **Síaðu aldrei á `active`; notaðu `status != 'urelt'`.** | — | `audit-status-gildi.cjs` |
| **The tæki→starfsstöð FK join hides no live in‑service customer** | `153` counts devices by `uttaeki.fyrirtaeki_id` (not folded client‑name); soft‑deleted excluded at `153:162` | `uttaeki_null_fid` | `audit-fk-join.cjs` |
| **Rekstrarfélaga-staðir hrúgast ekki saman á kennitölu** | `175` live-raðir bera `co_id = fyrirtaeki.id`; `companyForBld` giskar aldrei `hits[0]`; `document_pairs` lyklað á `fyrirtaeki_id` (ekki base) | — | `audit-rekstrarfelog-sites.cjs` |
| **Rekstrarfélög = kennitala + staðurinnúmer** | `payday-push` `accountingCost` `"kt nr. N"` aðeins þegar `_siteTrusted`; POS giskar ekki `.limit(1)` á fyrsta hótel | — | `audit-stadur-nr.cjs` |
| **Payday-höfnun á rafrænum reikningi (XML) er aldrei þögul — og lendir hjá Agnari sem spurning** (14.09.2026, hert 15.09.) | `payday-push` varaleiðin (`/electronic invoice/i`) kallar `skraXmlHofnun` bæði þegar endurtilraun án XML tekst (á eftir `markSaleInvoiced`) og þegar hún mistekst; sendingin heldur áfram eins og áður. Skráningin fer í `app_problems` OG stofnar eitt mál per sölu á Þjónustuborðinu: á Agnar, merkt `samthykki` + `spurning` („Þarf svar frá þér" í 368aa), með samantekt „Þarf frá þér: …" eftir því hvort pósturinn fór, netfang vantaði, þetta voru drög eða enginn reikningur varð til. Hún gleypir villur (3 s þak á öllum þremur köllum) og ber enga kt í texta. `166` sýnir villuna strax í glugga (`synaXmlHofnun`, allur breytilegur texti um `esc`), bæði í stakri sendingu og fjöldasendingu | `payday_xml_hafnad` (`warn` = „does not accept", annars `error`) + mál með töggunum `payday-xml` + `spurning` | `audit-payday-xml-skraning.cjs` (keyrir `skraXmlHofnun` á gervineti og `synaXmlHofnun` í gervi-DOM) |
| **Ársskoðun blár reiknings-punktur er per stað + úttekt** | `187` `hasReikYear`: `byCo` + unique-kt orphan; `hasConfirmedInvYear` = `v_uttekt_ar` / POS `solur.customer_id` (ekki Drive-einn); `vidskiptategund` sleppir brunakerfi/búð | — | `audit-arsskodun-inv-dot.cjs` |
| **Ársskoðun 🧾 er úttekt, ekki brunakerfi** | `187` `isUttektInvoiceTeg` + pair-skip; `isReportKind` telur ekki brunakerfi-PDF; `199` `invUtByY`/`invoiceServiceKind`; `175` `tegByInv` | — | `audit-arsskodun-inv-dot.cjs` / `audit-rekstrarfelog-sites.cjs` |
| **Slökk og brunakerfi mála ekki hvort annað** | Gátt `ar_slokk` / `bru_i_thjonustu` (ekki `sidasta_ar` fill-forward, ekki `er_i_thjonustu` sem Brunak.); `190` `isUttektInvoiceTeg` + `_pdByCo`; `175` hero/footer = `inService` | — | `audit-service-unmesh.cjs` |
| **Búðarsala parast aldrei sem úttekt — heldur ekki þegar reikningsskjalið kemur óstimplað úr appinu** (15.09.2026) | Gagnagrunnur: `trg_customer_documents_erfa_tegund` (BEFORE INSERT / UPDATE OF invoice_number) lætur reikningsskjal án tegundar erfa `solur.vidskiptategund` og kastar aldrei; `auto_pair_customer_document()` hafnar `bud` og losar reikning úr pari af rangri tegund þegar tegund skjals breytist (`+teg_breyting`) | — | `audit-para-tegund.cjs` (T1 röng pör, tegund sölunnar þegar skjalið er óstimplað · T2 óstimpluð skjöl með sölu) |
| **Kortið sækir flísar á þjónustu sem svarar okkur — hvorki lokaða né lykil-kræfa** (16.09.2026) | Sjö kóðastaðir (`155`, `161`×2, `178`, `219`, `268`, `newfeatures.js`) sækja flísar á `server.arcgisonline.com/.../World_Street_Map` með höfundarmerkinu `Flísar © Esri, HERE, Garmin, © OpenStreetMap contributors`. OSM lokaði á appið („Access blocked"-mynd) og CARTO prentar „API KEY REQUIRED" yfir flísarnar án lykils — **bæði skila stöðu 200**, svo kortið verður ólæsilegt án þess að nokkurt kall falli | — | `audit-kort-flisar.cjs` |

---

## Þögnin sjálf — sex verðir bættust við 17.–18.09.2026

Agnar: *„takkinn gerir ekki það sem hann segist gera. Þetta hefur verid gegnumgangandi
rugl fra upphafi."*

Rótin reyndist vera EIN staðreynd um supabase-js, ekki mörg slys:

> `.update()` · `.insert()` · `.upsert()` · `.delete()` · `.select()` **kasta aldrei.**
> Villan kemur í `.error`. `try/catch` í kringum þau gerir því **ekkert**.

Afleiðingin var alltaf sú sama: „✓ Vistað" birtist hvort sem skrifið komst inn eða ekki.
**95 slíkir staðir voru gerðir heiðarlegir** og 67 þagnir skoðaðar og staðfestar réttar.

| Varið útkoma | Vörður | Athugasemd |
|---|---|---|
| **Ekkert skrif má standa ólesið** — annars segir viðmótið „✓ Vistað" um eitthvað sem gerðist aldrei | `audit-oskodud-skrif.cjs` | 55 fundust, 53 lagfærðir. Skrall: má aðeins lækka |
| **Brostinn LESTUR má aldrei lesast sem „ekki til"** — það býr til tvítekið tæki / fyrirtæki / verkbeiðni, þ.e. tvítekna reikningslínu | `audit-lestur-fyrir-innsetningu.cjs` | Verra en óskoðað skrif: misheppnað skrif skilur ekkert eftir sig, hér verður til **röng röð**. Saklausir staðir eru nafngreindir með ástæðu, ekki taldir |
| **`window.supabase` er SAFNIÐ, ekki biðlarinn** | `audit-supabase-safn.cjs` | `02-vidsk-tab.js` hafði þetta — viðskiptavinalistinn hlóðst **aldrei** og villan var ólæsileg í þrjár vikur (`w.from is not a function` í þjöppuðum búnti) |
| **`DB.sb` má ekki grípa við hleðslu** — hann er `null` þá (`DB.init` keyrir á DOMContentLoaded) | `audit-bidlari-vid-hledslu.cjs` | Pappi sem gerir það slekkur á sjálfum sér og heil sýn hverfur án villu |
| **Villuskýrslur úr raunnotkun verða að vera læsilegar** | `audit-sourcemap.cjs` | Án korts sagði hver skýrsla `_bundle-2.abc.js:343:7899` og nefndi hvorki skrá né línu. 75 óleystar villur voru ólæsilegar af þeirri ástæðu **einni**. Varpa með `tools/varpa-villu.cjs` |
| **Röðin á GREIÐA-takkanum má ekki breytast óvart** | `audit-kassa-hlustarar.cjs` | Kassinn ber **sex** smellihlustara. Sjá þekkta misræmið hér að neðan |

### Þekkt og ÓLAGAÐ, meðvitað: `106-checkout-unit-prompt.js`

Mælt með `tools/smoke/arekstrar.js` í lifandi viðmóti. `#pos-checkout` ber sex hlustara.
Tvö hliðin sem virka (`07-sala-checkout-dialog.js`, `264-beidni-gate.js`) nota sama rétta
mynstrið: **umboð á `document` í capture-fasa + endurkomuflagg**. Þau komast að á undan
`checkout()` og geta því raunverulega stöðvað söluna.

`106` ætlar sér það sama — athugasemdin segir „capture phase, runs first" — en er sá EINI
sem hengir sig á hnútinn í **bubble**-fasa, á eftir `js/pos.js`. Afleiðingar:

- `preventDefault()` stöðvar **ekki** `checkout()` (það er þegar farið af stað — `checkout`
  er `async` og skilar við fyrsta `await`, svo salan verður til hvort sem er);
- `stopImmediatePropagation()` stöðvar hins vegar `00-legacy.js:720`, sem speglar söluna í
  `sala_transactions` og skráir viðskiptavininn.

Endurræsingin (`SKIP_ATTR` + `btn.click()`) felur þetta í flestum tilvikum. **Hætti
notandinn við tækjagluggann er engin endurræsing:** salan er orðin til og `720` keyrði aldrei.

**Þetta er ekki lagað.** Kassinn er ekki staður fyrir ágiskanir. Vörðurinn prentar misræmið
í hverri keyrslu og fellur á **nýjum** hlustara, en stöðvar ekki ýtingar. Þegar lagfæringin
kemur: taktu athugunina út úr verðinum um leið.

### Prófunartól (ekki verðir — keyrast í vafra)

| Tól | Hvað það gerir |
|---|---|
| `tools/smoke/lygaprof.js` | Lætur **öll** skrif mistakast, smellir á alvöru takka, og fellur ef eitthvað sem **sést** fullyrðir árangur. Engin gögn snert |
| `tools/smoke/arekstrar.js` | Hvaða pappar slást um sama hnútinn. Svarið við „takkar virka ekki — mjög random" |
| `tools/varpa-villu.cjs` | `_bundle-2.78a.js:1:15919` → `js/patches/00-legacy.js:732` |

---

## The rules — do not cut the power line

0. **Go through the map before you touch the network.** Any Claude session or
   agent about to edit a guarded path MUST first (a) read this file, (b) run the
   **`netvordur`** guardian agent to review the change (`subagent_type: netvordur`),
   and (c) get `node tools/audit-all.cjs` green — **before and after** the edit.
   Do not cut a wire you have not traced on the map. If `netvordur` says
   **CUTS-A-WIRE**, reconnect it before pushing. The guardian is the last barrier
   between a change and live customers.

1. **Never remove or weaken a guard** without a replacement guard **and**
   re‑running its audit green.
2. **Any change to a guarded path** — invoice OUT (`10` / `233` / `254`), kt save
   (`121` / `pos.js`), readiness (`153` / `187`), billing (`payday-push.cjs`) —
   **must keep the guard and run `node tools/audit-all.cjs` before pushing.**
3. **Every new feature that can fail must call `window.logProblem('kind',
   'detail')`** at the failure point. No silent failures. (Kinds are short slugs;
   detail is free text — **never a personal kennitala**.)
4. **Every new invariant gets a `tools/audit-<name>.cjs`** (copy an existing one).
   `audit-all.cjs` picks it up automatically — that's how the net grows.
   *30.12.2026:* verðirnir keyra þrír í einu en gagnavörður aldrei nema einn (`AUDIT_SAMHLIDA=1` = allt í röð) og hver ný vörður má því ekki treysta á röð hinna.
   Grunnlína `audit-pagination` er 4 (var 20). `audit-agentar` fellir úrelta agentaskrá eftir 3 daga ósnerta; dauða vísa strax.
5. **Guards never block a save.** OUT/review side only.
6. **Never log or store a personal kennitala** in the registry or in Charlize —
   kinds + context only. (Company kt on an invoice is fine; a *log line* is not.)

---

## The begin‑to‑end test

```bash
node tools/audit-all.cjs
```

Runs every `tools/audit-*.cjs`. **GREEN** = all invariants hold at their known
baseline. **RED** = a new violation appeared (a guard is leaking, or new bad data
was created) — investigate and fix **before** pushing. This is "run the test that
it will hold." Do it before every push and after adding any bulb.

Each data audit carries a `BASELINE` = the count of *already‑existing* bad rows on
2026‑08‑20 (e.g. 40 old blank sales, 10 old kt‑trap sales). The audit is green at
or below its baseline and red if the count **grows** — growth means the guard let
a new one through, or a new bad row was created that needs a look. Backfilling the
baseline rows and lowering the constant is how the net tightens over time.

---

## How to add a bulb (a new feature) without cutting the line

1. Build the feature.
2. If it can fail, wire `window.logProblem(kind, detail)` at each failure point.
3. If it introduces an invariant ("X must always be true"), add
   `tools/audit-X.cjs` (copy the pattern; set a `BASELINE`).
4. `node tools/audit-all.cjs` → green.
5. Push → PR → preview → merge. The 3×/day sweep now watches your new signal too.

---

## The wiring — where each piece lives

- **Registry:** `js/patches/309-problem-registry.js` (`window.logProblem`) → Supabase table `app_problems`, view
  `v_app_problems_open`. Loaded right after `db.js` so it sees every later patch. Unhandled JS errors are NOT here:
  `js/villuvakt.js` (first script on the page) sends them to the `villur` table (`/api/villur`).
- **Guards:** `js/patches/233-uttekt-pdf-autosave.js` (PDF), `254-receipt-sender.js`
  (send), `121-pickup-checkout.js` + `js/pos.js` (kt), `netlify/functions/payday-push.cjs`
  (billing).
- **Audits:** `tools/audit-*.cjs`, run together by `tools/audit-all.cjs`.
- **Sweep:** Routine `trig_013hqjttRBk7TqbrPum2MskF` — 3×/day (08/13/18), reads
  `v_app_problems_open` + `automation_runs`, opens a draft fix or pings Agnar only
  on need.
- **Guardian:** `.claude/agents/netvordur.md` — the `netvordur` subagent reviews any
  change to a guarded path against this map + `audit-all` and rules **SAFE** or
  **CUTS-A-WIRE**. It is Rule 0 above — the last barrier before live customers.
- **The map:** the visual power grid lives on Miro (recorded in Charlize, topic
  `kerfiskort`) — origins → flows → data → outputs, secured baseline in green,
  open risks in red. Keep it current when the wiring changes.
- **Memory:** Charlize (`charlize_knowledge`) — the 5 root causes + this net's
  lessons (scope `slokkvitaeki` / `kerfi`). Read before changing; write when you
  learn.

---

## Session log — what was made bulletproof

- **2026-12-30 (reikningur, kreditreikningur og tilboð í nýja útlitinu — `10` og `233` VARÐAR skrár, líka `602`; netvörður: CUTS-A-WIRE → lagað)** — reikningsglugginn (10) og reiknings-PDF-ið (233) eru smíðuð úr Skjalasniðinu (604) með gamla skjalið sem heimild og varaleið; engin tala er reiknuð upp á nýtt. Netvörður fann fernt og það var lagað fyrir birtingu: (1) frávik í sjálfsprófun 10 skráði texta af reikningnum (nafn, lýsingu, kennitölu) í `app_problems`: skráir nú aðeins tegund, stað og lengd (regla 6); (2) prófið bar sýnilega 233-skjalið saman sem poka af tölum og sá ekki víxlaða dálka: nú reit fyrir reit eftir x-hniti gamla skjalsins, og báðar víxlanirnar falla; (3) tómt eða ekkert PDF úr nýju teikningunni gat farið út um `saveForSale`, 240 og 560: undir 1 KB fer gamla PDF-ið; (4) letursókn sem svaraði aldrei tafði hvern reikning um 45 sek.: 602 gefst upp eftir 8 sek. og bíður ekki aftur næstu tvær mínútur. Endurmat fann tvennt til: (5) `audit-all` og CI keyra ekki `test/`-skrár, svo netið var grænt á víxluðum dálkum: `audit-skjalasnid-reikningur.cjs` keyrir prófin nú; (6) kerfisletur í stað Poppins skráði ekkert: `skjalasnid_letur_brast`. Mælt í Chromium: tómt PDF → gamla skjalið og skráning; letur hangir → 8,4 sek., sami texti. ÓMÆLT: Safari, Firefox, raunverulegur sími, og hvort póstfallið þolir 3 MB viðhengi ásamt öðrum.
- **2026-12-28 (systkini heildarrýninnar — `153` VÖRÐUÐ skrá, `548` og `386` reikningsgerð; netvörður: SAFE)** — `153`: „af Y“, spjöldin og samanburðurinn eftir ↻ sleppa ekki lengur félagi með opið verk sem listinn sýnir. `548` og `386` hunsa seint svar um félag eða kerfi sem var valið á undan. Ný `DB.anKreditfaerdra()`: kreditnóta og kreditfærður reikningur teljast ekki ógreidd krafa í `368`, `48`, `20`, `82` og `00-legacy` (var þegar rétt í `166`, `167`, `302`, `369`). Próf: `test/ryni-heild-20261228.test.cjs`.
- **2026-12-28 („fela slepptu“ felldi Ársskoðunarlistann — `153` VÖRÐUÐ skrá; netvörður: SAFE)** — `filteredSorted()` kallaði á reglu sem bjó inni í `render()` og gaf ReferenceError. Reglan er nú `erIVopid(c, curYear)` á efsta stigi, orðrétt sama regla. Netvörður bar gömlu og nýju útgáfuna saman á 400 gerviröðum í 32 tilvikum: sama útkoma þegar sían er slökkt, ekkert hrun þegar hún er á. `153` og `360` bera sama `?v=`. Sama yfirferð: `494` hunsar seint svar frá eldri opnun körfunnar (reikningur gat lent á röngu félagi), `585` telur kreditfærðan reikning ekki ógreiddan. Próf: `test/ryni-heild-20261228.test.cjs`.
- **2026-12-24 (svarið týnist eftir að skrifin tókust, ýtt er aftur — `121` VARÐIN skrá, líka `26` `142`)** — 26: á undan kreditnótu er leitað að annarri á sömu sölu með sömu upphæð, og á undan leiðréttum reikningi að leiðréttingu á sama númeri; finnist hún er númerið sagt og sjálfgefið verður engin ný, bregðist leitin er ekkert vistað. Sé fyrri nótan notuð og krafan enn í Payday er spurt um afturköllun. 142 „Leiðrétta“ opnar leiðréttingu sem er þegar til (sama regla og 580). 121: afhending opnuð aftur bætir ekki varahlutum af verkstæðinu á söluna í annað sinn — borið saman per hlut og magn við „Viðbót:“ í [Sótt]-nótunni OG línurnar, svo nýr varahlutur týnist ekki, og glugginn segir hverju var sleppt. Annar greiðslumáti en á fyrri viðbótarsölu: báðir sagðir, sölunni er aldrei breytt sjálfkrafa. Próf: `test/reikningsleidir-lesa-villu.test.cjs`.
- **2026-12-24 (brostin uppfletting er ekki „ekkert til“ — `121` og `js/pos.js` VARÐAR skrár, líka `165` `580` `26` `92` `273` `291` `546` `548`)** — supabase-js kastar ekki: villan kemur í svarinu og leið sem les aðeins `data` bjó til annan reikning, aðra leiðréttingu eða sölu án kennitölu. Nú er `error` lesið á undan hverri stofnun. Vettvangur (165) og Sala stöðvast ALDREI: spurt eða sagt frá, félagið lesið aftur einu sinni. 580, 121, 26, 291 og 546 stofna ekkert og bjóða að reyna aftur. 121: viðbót við senda sölu er stofnuð á undan athugasemdinni, sem ber númer hennar; mistakist athugasemdin er það sagt en ekki kastað, og eins viðbót sem er þegar til er boðin í stað annarrar. Próf: `test/reikningsleidir-lesa-villu.test.cjs` (venjuleg leið = nákvæmlega ein sala, engin aukaspurning).
- **24.12.2026 — árið fylgir verkinu, ekki dagatalinu.** Opin úttekt frá fyrra ári sem er rukkuð í janúar var stimpluð á nýja árið og staðurinn datt úr „eftir“ allt árið. `IVinnslu.verkAr` (476) ræður nú í 266, 190, 270, 165, 166, 168, 191 og 122. „Eftir“ við hlið króna alls ársins ber allt borðið (153 `eftirAnIVBord`), sama regla og rauða spjaldið. Vírar: `test/aramot-heildarleid.test.cjs`, `test/aramot-verk-fylgir-ari.test.cjs`, `test/ars-virdi-stadir.test.cjs`.
- **2026-12-24 (óviss sending: svarið týnist en reikningurinn varð til — `payday-push.cjs` VÖRÐUÐ leið)** — slitnaði tengingin, svaraði Payday 5xx eða dó fallið í miðju kafi losnaði frátektin og næsti smellur stofnaði annan reikning. Nú ber villan `ovist`, frátektin `krafa_sendir_at` stendur og `finnaIPayday` leitar að R-númeri sölunnar (`reference`) áður en nokkuð er sent aftur: finnist reikningurinn er salan merkt send, annars fer krafan einu sinni. Náist ekki að gá fer ekkert (`gate: ovist`). Skýr höfnun (4xx) losar frátektina strax eins og áður. Venjuleg sending er óbreytt og flettir engu upp. Próf: `payday-oviss-sending` (12, 11 falla á gamla kóðanum).
- **2026-12-24 (0 kr sala, tóm viðhengi, „aðeins krafa“ sagt fyrirfram — `payday-push.cjs` VÖRÐUÐ leið + `166` + `email-send.js`; netvörður yfirfór: CUTS-A-WIRE → lagað)** — (1) 100% heildarafsláttur féll út á leiðinni í Payday og fullt verð fór í banka: 0 kr sala fær nú 422 `ekkert_ad_rukka` í sendingu, drögum og forskoðun, engin yfirskrift. (2) Frátektin `krafa_sendir_at` er aðeins losuð af kallinu sem TÓK hana (`tekid`): forskoðun sem féll losaði áður frátekt annarrar sendingar og tveir reikningar urðu til í Payday. (3) Fjöldasendingin athugar afhendingu á undan staðfestingu (mest 15 s); breytist valið á meðan er ekkert sent. (4) Náist eitt viðhengi af fleirum ekki, eða sé það örugglega tómt, fer pósturinn ekki og skjalið er nefnt. Próf (falla á gamla kóðanum): `payday-afslattur-null-kr`, `krofusending-val-breyttist`, `krofusending-adeins-krafa-fyrirfram`, `email-send-tomt-vidhengi`.
- **2026-12-24 (takkinn „Sjá reikning“ eftir sölu — `js/pos.js` VÖRÐUÐ skrá, aðeins smellhlustari `_ps-view`; líka `218` `56` `120` `261` `553`; netvörður: SAFE)** — takkinn kallaði `App.switchView('reikningar')`, síðu sem er ekki til, og skjárinn varð auður. Nú opnar hann reikninginn um `SubRoutes._routes.sale` (235). Rótin löguð í `218`: ósmíðuð síða er opnuð með hnappi stikunnar og óþekkt síða skilar fyrri síðunni og fer í `logProblem('sida_ekki_til')`. Kennitala, greiðsla, vistun og Payday-sending ósnert. Vörður `tools/audit-sidur-til.cjs` (rauður á gamla kóðanum, 4 brot), próf `test/osmidud-sida.test.cjs`.
- **2026-12-17 (rýni b55-hradi: netvörður CUTS-A-WIRE → lagað — `153` VÖRÐUÐ skrá, aðeins merkið `uttaeki_null_fid`; líka `238` `103` `85` `175`)** — (1) `153` `loadActiveUnitsByFid`: minnisgreinin (`urMinni()` → `DB.cache.units`, nýtt 17.12 í verki 4a578011) taldi aldrei virk tæki með `fyrirtaeki_id == null`, svo merkið `uttaeki_null_fid` (röð 65 í töflunni að ofan) kviknaði EKKI á köldum opnun og bakstaðan var ósýnileg á Kerfisheilsu. Nú sama talning og sama `logProblem` (sama heiti, fingrafar og texti) og í netskönnuninni, 3 línur. Readiness-settið (`byFid`) og `loadNextInspByFid` ÓBREYTT: null-FK tæki sleppt eins og áður, `153/187` að öðru leyti ósnert. (2) `238`/`103`: „vantar í mitt yfirlit“ var túlkað sem „þjóninn vantar“ og sent upp við hleðslu og við hverja stillingabreytingu; `AppSettings.isLoaded()` er true líka eftir misheppnaðan lestur, svo hikstandi tæki gat lagt gamla útgáfu yfir nýrri, vakið eyddan punkt og yfirskrifað nýrri verkstæðisnótu. Nú fer aðeins upp það sem notandinn gerði hér og beið (238: varanlegt mengi `adstod_watchlist_pending_v1`; 103: `p=1`) og gamalt staðbundið aðeins eftir STAÐFESTAN lestur (`AppSettings.serverRead()`, nýtt í `85`, true aðeins í greininni þar sem þjónninn skilaði stillingum). (3) `175` „↻ Uppfæra“ sækir fyrirtaeki beint (`frKrefjastFersks`) í stað sameiginlega leitarlistans (114, allt að 30 sek.). Próf: `test/vistun-milli-taekja.test.cjs` (sönnunarpróf rýnis) og `test/rynd-b55-hradi.test.cjs`.
- **2026-12-30 (eigin viðhengi — `254`, `309`, `176`, `240` um nýja `601-eigin-vidhengi.js`; `gmail-send.js` í brunaholf)** — Sendigluggarnir taka við skrám úr tækinu. **Varin útkoma:** eigin skrá má aldrei fela tóman reikning. Í `254` leggjast þær við EFTIR `_okAtts`-vörnina (`blank_invoice_blocked`), og póstur yfir 4 MB er stöðvaður með skýringu í stað þess að falla á 6 MB þaki Netlify. Svari Gmail 413 fer SAMI póstur einu sinni um upphleðsluleiðina (413 = ekkert var sent, svo ekkert tvísendist). Próf: `test/eigin-vidhengi.test.cjs`, `brunaholf/test/gmail-send-vidhengi.test.js`. Sama dag: `audit-krafa-ekki-send` fellir ekki lengur á ósendri kröfu yngri en 7 daga, því hún bíður nú viljandi í Kröfu yfirliti. **Netvörður: CUTS-A-WIRE → lagað:** (1) skrá sem bregst í lestri eftir smell stöðvar póstinn (`tilbuin()` kastar); (2) lokaður gluggi stöðvar sendingu sem bíður eftir skrá eða teikningu; (3) heiti eigin skrár merkir reikning ekki sendan (`eigin` í `postur-senda`); (4) stika valinna krafna er á z-index 99990: undir öllum gluggum og yfir Vinnutölvu-merkinu (378, 99980).
- **2026-12-30 („Vegna“ sett eftir á — `142`, `233`, `10`; netvörður: CUTS-A-WIRE → lagað)** — Reitur í söluritlinum skrifar fremst í `athugasemdir`, á undan innri færslum, svo `hreinsaNotu` í payday-push tekur textann með. **Varin útkoma:** innri færslur haldast stafrétt og línubilið á undan „Kt:“ helst (án þess færi kennitalan á kröfuna). Nóta með tímastimpli prentast ekki lengur á PDF-ið okkar. Próf: `test/vegna-i-soluritli.test.cjs`.
- **2026-12-30 (sala á reikning sendir ekki kröfu sjálf — `07` `121` `166` `pos.js`)** — Agnar: „hafðu kanski frekar að það fari bara frekar í kröfuyfirlit“. Reglan frá 07.12. (send um leið og sölu lýkur) er fallin: krafan bíður í Ósendar og fer aðeins þaðan. `sendaIReit`/`sendaStrax` eru farin; `bidurIReit` segir að hún bíði og opnar hana. Próf: `test/sala-krafa-stadfesting.test.cjs`.
- **2026-12-30 (netfang reikningsins slegið inn þar sem sett er í reikning — `600` `07` `121` `142` `166` `pos.js` `payday-push.cjs`; netvörður: CUTS-A-WIRE → lagað)** — `solur.krafa_netfang` (tómt = skráð netfang gildir) gengur framar skráðu netfangi í payday-push; `body.email_override` framar öllu. Netvörður fann eldri leka: `customer_base_id` stendur eftir kennitölubreytingu og reikningurinn fór á netfang FYRRI viðskiptavinar. Nú gildir netfang grunnsins aðeins beri hann sömu kennitölu og salan, bæði í `buildPayload` og í `KrafaNetfang.skrad`; þessi tvö verða að velja eins, annars sýnir skjárinn rangan viðtakanda. Próf: `test/krafa-netfang.test.cjs`.
- **2026-12-30 (breytt innan gluggans: „Bakfæra R-… og gera nýjan“ — `142` `580` `167`; netvörður: CUTS-A-WIRE → lagað)** — greidd kort-/reiðufjársala án Payday og send ógreidd krafa opnast nú breytanlegar í 142; einn takki gerir nýju söluna og kreditfærir gömlu um sömu röð 580. Greidd KRAFA er áfram læst. Varnirnar: (1) allt endurlesið eftir staðfestingu, rétt fyrir insert, og `aaetlun` stöðvar ef önnur KLÁRUÐ leiðrétting er á sama R-númeri (tvær vélar); (2) stöðvist röðin fær nýja salan „Klára bakfærslu á R-…“ og er ekki sjálf bakfæranleg á meðan; (3) 0 kr sala er undanskilin (26 kreditfærði fullt línuverð); (4) glugginn er `inert` meðan vistað er; (5) nýr kúnni eða ný kt núllar `customer_base_id`. Heildarafsláttur fer á línurnar AÐEINS þegar samtalan helst upp á krónu. Próf: `test/breyta-innan-gluggans.test.cjs` + 5. liður í `tools/audit-breyta-reikningi.cjs`. Kerfið endurgreiðir ekkert í posa: textinn segir hvað á eftir að greiða eða endurgreiða.
- **2026-12-17 („Breyta reikningi“ — `580` NÝ, `142` `26` `516` `166` `333`/`563`; netvörður yfirfór: CUTS-A-WIRE → lagað → SAFE)** — Agnar vildi eina staðfestingu í Kröfuyfirliti sem klárar nýjan reikning, afturkallar gamla í Payday, kreditfærir hann og lætur skýrslu fylgja. Röðin (`BreytaReikningi.keyra`): klára nýjan (ósend, payday-push neitar að senda hana, 409 `leidretting_kredit`) → `payday-push {action:'cancel'}` **á undan** kreditfærslu, sendimerki lesin til baka → `CreditInvoice.kreditFullt` (nýtt útflutt fall, `createCreditNote` óbreytt) → skýrsla (516 `anSpurningar`) → lestur til baka. FAIL-CLOSED: aðeins SENT í `payday_invoices_slokk` er afturkallað; DRAFT (afturköllun gæti SENT það, 369:177), PAID, óþekkt staða og hlutakredit stöðva allt. Kerfið sendir ekkert. Nýr vörður `tools/audit-breyta-reikningi.cjs` (aðeins cancel · cancel á undan kredit · hindranir · engin bein skrif · skýrsla án spurningar aðeins á staðfestingarleiðinni), `audit-ein-heimild-krofur` fékk 580 í LEYFDAR (per-sölu forsenda). Prófað í hermi (`test/breyta-reikningi.test.cjs`, 19 próf, stökkbreytingar gripnar); `cancel` gegn alvöru Payday og kapphlaup tveggja véla á sömu sölu (tvöfalt kredit mögulegt) eru ÓSANNAÐ/þekkt: eftirfylgni — læsing og gátt í payday-push gegn endursendingu gamla reikningsins á milli afturköllunar og kreditfærslu. Sölu-ritillinn (`#_se-dlg`) fékk ramma milli app-hauss og botnstiku (333/563): titillinn og Vista/Loka lágu áður undir króminu í Fjármál-appinu.
- **2026-12-16 (afhending: þjónustuskipti áður en krafan uppgötvast — `121` VÖRÐUÐ skrá, aðeins birting)** — ferska röðin felldi línubreytingarnar út en tækjaröðin sagði enn „verðið fylgir valinu“ og línuritillinn teiknaði gömlu línurnar. Nú teiknað aftur úr fersku röðinni. Próf: `sott-send-sala`.
- **2026-12-16 („Klára heimsókn“ á eldri kúnnasíðunni, `158`)** — stimplaði alltaf daginn í dag og +1 ár. Notar nú `SlokkVisitDate.skodun` eins og 165, sýnir dagsetningarnar í staðfestingunni, skráir söguna og ársskoðunarárið eftir sama degi (árið aldrei lækkað) og sleppir ónýtum tækjum og tækjum í geymslu. Próf: `klara-heimsokn-eldri-sida`.
- **2026-12-16 (sending án netfangs, `166`)** — hafnaði Payday rafrænum reikningi og ekkert netfang var til stóð „sent í pósti“ (og í stakri sendingu með `bord_sleppt` kom ekkert). Nú segir stök sending, fjöldasending og söluglugginn: aðeins krafa stofnuð, reikningurinn fór ekki, biddu um netfang. Próf: `krofusending-ekkert-netfang`.
- **2026-12-16 („Senda“ í árayfirlitinu, `199`)** — vistað reiknings-PDF var hengt beint við án samanburðar við söluna. Eigi reikningurinn sölu fer hann nú um `ReceiptSender.invoiceAttachment` eins og 253/311; vistaða skráin fer beint aðeins þegar engin sala er til. Próf: `aryfirlit-senda-reikning`.
- **2026-12-16 (afhending: krafan fer meðan glugginn er opinn — `121` VÖRÐUÐ skrá)** — fyrri lagfæringin skrifaði rétt (viðbót á nýja sölu) en þagði, og glugginn sýndi áfram eldri söluna + viðbót sem heild. Nú stöðvast án skrifa, glugginn uppfærist og sýnir „GREIÐIST NÚNA“ (aðeins viðbótin); send sala sýnir aldrei heild með eldri upphæðinni, og kvittunarglugginn sýnir greidda upphæð án þess að senda nýtt. Próf: `sott-send-sala`.
- **2026-12-16 (kvittun með kt og heimilisfangi annars aðila — `10` VÖRÐUÐ skrá + `121`)** — `121` fletti `solur.customer_id` (= `fyrirtaeki.id`) fyrst upp í `vidskiptavinir`, sem hefur eigin númeraröð, og `10 renderFromSale` lét uppflettinguna yfirskrifa kt sölunnar. Nú flettir 121 aðeins í `fyrirtaeki`, og `10` bætir aðeins við upplýsingum um SAMA aðila (sama kt; án kt nákvæmlega sama nafn; staðgreiðslusala ekkert) — sama regla og `233 kaupandi()`. Próf: `test/kvittun-sami-adili.test.cjs` (5 af 6 rauð á eldri kóða).
- **2026-12-16 (tvísending pósts — `postur-senda.cjs`, `254` VÖRÐUÐ skrá, `email-send.js`)** — Payday var þegar varið (`takaFra`); pósturinn ekki. `postur-senda` tekur nú lykil úr efni póstsins frá í `app_kv` (`postur_einu_sinni:<sha>`) áður en sent er: nákvæmlega sami póstur innan 10 mín → 409 `TVISENDING`, vafrinn spyr og sendir aðeins með `senda_aftur`. 4xx frá póstþjóni losar lykilinn, óvíst heldur honum, bili grunnurinn fer pósturinn samt. `email-send` (Resend) fær `Idempotency-Key`. Próf: `test/postur-tvisending.test.cjs`.
- **2026-12-16 (úrelt reiknings-PDF — `254` VÖRÐUÐ skrá + `121`)** — 517 (17.11) endurgerir PDF þegar ritill eða verkspjald breytir sölu, en afhending (121) sendi engan atburð og `254` notaði vistað afrit þótt upphæðin viki, líka á ósendri sölu. Nú kallar 121 `ReikningurSolu.eftirBreytingu` eftir að hafa breytt línum, og `254` teiknar PDF-ið úr sölunni sé hún ósend og afritið úrelt (send sala heldur útgefnu afriti). Próf: `reikningur-pdf-fylgir-solu` 6b, `sott-send-sala`.
- **2026-12-15 (greiðslufrestur kúnna ræður gjalddaga — `payday-push.cjs` + nýr vörður `tools/audit-payday-greidslufrestur.cjs`; netvörður yfirfór PR #1115: SAFE)** — Center Hótel samdi um 22 daga (póstur 04.12.2026) en `buildPayload` reiknaði alltaf útgáfa+7 og eindaga +3 og las aldrei skilmálann. Nú: fyrsti skilmáli með texta („Krafa í banka N dagar", staður á undan félagi, aðeins ef kt passar við söluna) ræður; eindagi N, gjalddagi N-3; enginn fjöldi, N<10 eða N>90 = óbreytt 7+3. Mælt í grunni: 190 félög „10 dagar" og 260 „Staðgreiðsla" óbreytt; aðeins customers_base 146 og fyrirtaeki 192–201 (nema 1627/1750) eru á 22. Netvörður: 27.000 samsetningar HEAD gegn vinnutré, enginn munur á payload utan dueDate/finalDueDate. Vörðurinn mælir hjálparann og raunverulegt `buildPayload` á 23 dæmum (kt-hlið á stað og félagi, Staðgreiðsla erfir ekki 22). Athugið: fellivalmyndin í `03-vidsk-revamp` býður „14 dagar" og „30 dagar" — hvert slíkt félag fær nú nýja daga. Þrjú rauð (agentar, teikning-nytt, vafrastada) eru jafn rauð á hreinu tré.
- **2026-11-29 (EIN heimild um stöðu staðar — `312` les `v_stadur_stada`, `153`/`199` lesa mánuðinn úr henni; VÖRÐUÐ skrá 153 snert)** — netvörður
  CUTS-A-WIRE → þrír vírar tengdir: (V1) blobbið í vafranum ræður handvirku vali strax, canon aðeins fyrir skýrslu-/reikningsmánuð (60 s TTL 312
  hefði annars endurvakið hreinsaðan mánuð); (V2) `audit-canon-stadur` endurskrifaður á `v_stadur_stada` — **anon-lykillinn les ekki lengur
  kjarnatöflurnar né `v_stadur_yfirlit` (síðan ~24.11.2026)**, svo vörðurinn mælir kyrrstætt (sql-skráin, 312-dálkalistinn, 153/199-síurnar) og
  lifandi aðeins fái hann 200; 401 er sagt berum orðum „EKKI MÆLT lifandi", ekki grænt; (V3) mælt í grunninum: `v_stadur_stada.manudur` ==
  153-keðjan fyrir alla 644 í þjónustu, `v_next_inspection` gamla == nýja 1309/1309, og `report_year`/`invoice_year` sem 312 ber áfram eru nú
  facts-árin ein (`skyrslufacts_ar`/`reikningsfacts_ar`) — víðu árin (skjöl + sölur) víkja á 377 stöðum og standa til hliðar fyrir nýja lesara.
  Línurnar að neðan sem nefna `v_stadur_yfirlit` lýsa sögunni; leiðin sem kóðinn les í dag er `v_stadur_stada` (`docs/STADUR-STADA.md`).
- **2026-11-10 (1000-raða þakið í þekkingargrunninum — `tools/minni.cjs`; engin vörðuð leið snert)** — Við uppfærslu minnisbókarinnar kom í ljós að hún las 1000 af 2.133 virkum staðreyndum (`limit=1000`, PostgREST-þak): 158 efni af 239 vantaði alveg, þar á meðal `oryggisnet`. Nú flettir `saekja()` 1000 í senn með fastri röð og KASTAR ef sóttar raðir stemma ekki við `content-range`-heildina. Nýtt: `node tools/minni.cjs --leit "<orð>"` (leit þvert á efnin; segir hvað hún sá EKKI). Þrjú systkini í hubbnum löguð í sömu umferð (charlize-stada, reikningspunktar kt-uppfletting, raddminni) með prófi sem var séð rautt á gamla kóðanum. Önnur lota hafði sama dag látið hausinn segja satt („1000 nýjustu af N") — glugginn stóð þó eftir; breytingarnar eru sameinaðar. Kúnnaminnið (scope `kunni`) er ekki lengur skrifað í bókina (repóið er opinbert; mál #1431). Mælt: bókin 228 efni (84 áður), 1.228 prentaðar + 116 sleppt (40 á efni) + 793 kúnnaminni = 2.137. MAELINGAR kafli 22.
- **2026-11-10 (eftirfylgni allsherjar úttektar 31.10. — nýr vörður `audit-regex-bakstrik`, `478` + `404`; engin vörðuð leið snert)** — Agnar: „fara í gegnum allar beiðnir úr þessu sessioni, athuga hvort það virki í raun, endurbæta". Allt úr #939/#453 var enn á sínum stað og hélt á lifandi vef (mælt með GET og höfnuðum POST; Viðskiptavinir 13.150.501 = Kröfu yfirlit 13.150.501). Leit að systkinum `R-d+`-villunnar (variant-analysis) fann þrjú til viðbótar, eitt komið í loftið sama dag: `478` „Vista mynd" skrifaði `.replace(/s+/g,' ')` og át hvert „s" úr skráarnafni („Dal hraun 10 Hú "), `404` skildi eftir bil fremst í takkatexta, og `ajour-myndayfirlit.cjs` í Brunahólfi setti „_" í stað „s". Lagað, `?v=` hækkað á 404 og 478. **Nýr vörður `tools/audit-regex-bakstrik.cjs`** (kóðavörður, les líka Brunahólf): prófaður RAUÐUR á öllum fjórum stöðum fyrir lagfæringu og á upprunalegu Payday-mynstrunum tveimur í tómri möppu; grænn á eftir með tvö leyfð tilvik (153 `h(ó|o)w*` — óútkljáð, vörðuð leið, ekki snert; `audit-skraarnofn-dags` — viljandi). `audit-all --static`: 81 af 82 grænir, eini rauði er gagnavörðurinn `skeytamidlun-vantar` (rauður á master líka). **Ekki mælt:** vafrinn — appið er komið á bak við innskráningu (`krefjast_slokk`), svo CLS við prófílopnun, Vörur-örgjörvi og „+N"-platan voru EKKI endurmæld í vafra 10.11. (mæliskriftin stoppa nú á hliðinu í stað þess að skila „CLS 0" af innskráningarsíðunni). **Ekki keyrt:** SQL-skrárnar tvær frá 31.10. (RLS-skráin bíður Agnars í máli #1536; vísar/hleðsluspá bíða staðfestingar sem birtist ekki hjá honum). Lærdómur: MAELINGAR kaflar 18–21.
- **2026-10-31 (allsherjar úttekt — `payday-push.cjs` + `488` + `js/vorur.js` + þrír verðir, netvörður yfirfór PR #939 31.10: SAFE)** — Úttekt átta agenta fann tvö mynstur þar sem `\d` hafði glatað bakskástrikinu: `payday-push.cjs:454` `/^Viðbótarúttekt við (R-d+)/` („d" bókstafur) gerði `_vbLina` ALLTAF tóma, svo „Viðbót við R-… (ný tæki)" fór aldrei á kröfuna; `488:123` `/^R-0d{5}$/` þekkti aldrei R-númer, svo dagsetning samreiknings án doc_date var aldrei sótt. Bæði lagað (`\d`). Engin viðbótarsala er enn til (0 raðir), svo ekkert fór rangt út. Vírinn: `description: [_vegna, _vbLina, _notes].filter(Boolean)` óbreyttur — aðeins númerið úr krafa_note fer út. **Verðirnir mæla nú hegðun, ekki texta:** `audit-payday-lysing` tekur `_vbM`-mynstrið úr skránni og keyrir það á krafa_note eins og 488 skrifar hana (krefst „Viðbót við R-001250 (ný tæki)"); `audit-vidbotaruttekt` keyrir hvert `/^R-0…$/`-mynstur 488 á R-001250. Mutation-prófað: gömlu mynstrin → báðir RAUÐIR; lagfærð → GRÆNIR. **`audit-uttekt-afslattarhopur-gogn` B-hluti:** las aðeins `discount_tier_id` (10 félög) og þagði um þrjá nýja staði sem fóru á fullu verði (afsláttur býr í `afslattur_pct`, 81 félag). B1: lifandi staður á 0 % þar sem systurstaður á sömu kt hefur afslátt → RAUTT (0 í dag). B2: úttektarsala án afsláttar þar sem systurstaður fékk afslátt sama dag eða fyrr → RAUTT nema á grunnlínu (R-001132, R-001071, R-000996 + nýfundin R-000670 Center Hótel Skjaldbreið; má aðeins styttast). Mutation: R-001071 tekið af → RAUTT. **`audit-solu-id`:** gengið-inn greinin las 14 daga glugga en hrópaði við 30 daga — gat aldrei kviknað. Nú sér sókn frá fastri dagsetningu (01.09.2026), „Staðgreitt"-drög teljast með, void/kredit/falin ekki; grunnlína R-000871/957/972/1055 (má aðeins styttast). Mutation: R-000957 tekið af → RAUTT. **`js/vorur.js`:** 500 ms tif kallaði `innerHTML.indexOf('vorur-grid')` — raðaði 3,84 m. stöfum (2.290 hnútar) í streng, 15–16 ms hvert tif; nú `querySelector('#vorur-grid')`. Mælt í vafra með öllum skrifum hleruðum: skriftutími 20 s kyrrstöðu á Vörum 970 ms → 150 ms. `audit-all`: 113/115 — rauðu tveir (`audit-skjal-endurkoma`, `audit-t-s-i` Krókur 77) voru rauðir á master fyrir breytinguna og eru gagnamál. ATH: Netvörður yfirfór PR #939 31.10: SAFE — buildPayload úr master og grein keyrt í vm á öllum 1.120 sölunum (með og án staðar): 0 munur; engin sala ber „Viðbót…“ í krafa_note í dag; `^`-akkerið í `_vbM` er það sem ver venjulegar kröfur (17 af 70 nótum bera R-númer annars staðar í textanum) og er nú læst í audit-payday-lysing.
- **2026-10-28 (viðbótarúttekt — yfirferð ALLRA sem fyrri reikningurinn tengist: 3 lesarar á peningakeðju, skjöl/stöður og tæki/viðmót)** — Agnar: „Þetta gæti tengst á marga staði. Farðu vel yfir allt sem fyrri reikningsgerðin tengdist og síðan seinni". Niðurstaða: ekkert hrynur, en tvö reikningur/ár-forsendur láku: 328/253/311/199/226/175/166 völdu „nýjasta/fyrsta úttektarreikning ársins" og tóku viðbótina í stað aðalreikningsins (328: viðvörunin „GREIDDUR" gat horfið; 166: viðbót merkti „reikningur sendur"). Lagað með EINNI heimild `VidbotUttekt.erVidbot(num, krafa_note)` (forskeyti OG skráð númer í app_settings `vidbot_uttekt.<co>.sala_nums`). Auk þess: skoðunarmánuður erfist úr facts (aldrei „október"), eldri skýrslu eytt EFTIR skjalaröð, „Klára heimsókn" býður viðbótina áður en annar HEILL reikningur verður til, sjálfgerð tæki (AER/Auto: samræmt/Generað/Stofnað) kveikja ekki spurninguna, T=S=I afrit eftir nýja skýrslu, `payday-push` fellur á nýjustu skýrslu ef slóð vafrans er dauð. Óleyst (ákvörðun Agnars / utan repo): Payday-lýsing viðbótar án „viðbót"-texta, `attach_report=false` sleppir hliðinu, `heilsucheck_solur`/`trio` (brunaholf) sjá viðbót sem tvítak, 219 Bílstjóri býr til tæki án fyrirtaeki_id, samreikningar án solur.customer_id sjá ekki kassann.
- **2026-10-28 (viðbótarúttekt — `488` + `168` + `payday-push.cjs` + `tools/audit-vidbotaruttekt.cjs`, netvörður CUTS-A-WIRE → lagað)** — Agnar: bætist tæki við eftir úttektarreikning á að birtast spurning „Viltu gera viðbótarúttekt?" (NEI sjálfgefið — „aldrei rukka mismun eftir á" stendur; JÁ býr til ÓSENDA viðbótarsölu með aðeins nýju tækjunum + nýja aðalskýrslu). Gildir aðeins tæki sem verða til frá 28.10.2026 (annars hefðu 93 félög / 960 tæki fengið spurninguna). Netvörður fann: skýrslubið vantaði, eyðing eldri skýrslu of víð, hlaup milli tækja, gömul tækjamynd, verkbeiðnir brugðust opið, afsláttarhópur gat dottið út. Lagað: ferskur lestur EFTIR confirm, strict verkbeiðnir, Klára læst án afsláttarhóps, `payday-push` hlið `vidbot_skyrsla` (409 ef engin skýrsla eða hún eldri en salan), 168 eyðir aðeins appgerðri úttektarskýrslu. Gildra: 131/75/170 skreyta hverja `<table>` með „Raðnúmer"-haus — kassinn er div-grind.
- **2026-10-20 (skýrsla fylgir vinnublaðskröfum — `payday-push.cjs` + `166` + `audit-slokkvikerfi-reikningur`, netvörður SAFE)** — Agnar: „vantaði held ég skýrslurnar við einhverjar“. Þurrkeyrsla (`{sale_id, dry:true}`) sýndi að sölur með source 'vinnublad' (SARA-drög, vidskiptategund 'uttekt'; R-001111…1115) fengu enga skýrslu hengda við Payday-kröfuna þótt skýrslan væri til og Kröfu yfirlit segði „fylgir kröfunni“ (R-000976/977/978 fóru svo 20.09). Gáttin (`attachReport`) hleypir nú líka 'vinnublad' í gegn; 'pos'/'sott'/null fá enn aldrei skýrslu. 166 `isUttekt` (viðvörun í Senda-glugga) fylgir. Vörðurinn KREFST nú 'vinnublad' í gáttinni. Mælt: dry-run fyrir og eftir (allar fimm festa skýrslu síns staðar og árs, kt í skráarnafni passar), stökkbreytt afrit í báðar áttir (pos/sott/uttekt-burt/||/if(false)/innsláttarvilla → RAUTT). Vitað og óbreytt: varaleiðin „any skýrsla if the year doesn't line up“ í `findReportPdf` á nú líka við 'vinnublad'.
- **2026-10-19 (SMS-stjórnborð + sjálfvirkar áminningar — `33`/`33a`/`sms-send`/`_sms-sjalfvirkt.cjs`, óháður yfirlestur fann 4 tvísendingagöt → lokuð)** — nýtt SMS-stjórnborð (Senda · Sjálfvirkt · Tegundir · Saga) og tafla `sms_saga` (þjónninn skráir hverja tilraun). Sjálfvirk áminning um tilbúin tæki (cron kl. 10:00, sjálfgefið SLÖKKT, stillt í stjórnborðinu: fyrsta skilaboð eftir N d, endurtekning á N d fresti, hámark, aldurstakmark). Óháður yfirlestur fann leiðir til að kúnni fengi tvö SMS; allt lokað: (1) EITT SMS Á SÍMANÚMER (kúnni með 3 verk fékk 3) — dedupe á númeri bæði í keyrslu og yfir daga, (2) FAIL-CLOSED við 1000 raða þak PostgREST, (3) `pending`-röð skrifuð ÁÐUR en Twilio er kallað — óvíst útkoma (tímamörk) er aldrei endursend, (4) ATÓMÍSKT CLAIM með einkvæmum lykli `(job_id, UTC-dagur)` svo samhliða keyrslur senda ekki báðar. Plús endurathugun (status/eytt/sími) fyrir hverja sendingu, hámark 10 sendingar og 25 tilraunir per keyrslu, 3 misheppnaðar → verk sleppt, strangara númerasnið. `sms-send` var OPIÐ öllum því EDGE_SHARED_KEY er ekki í Netlify env — nú upprunaathugun (aðeins slokkvitaeki.netlify.app) + þak 10/mín og 150/sólarhring (talið í sms_saga, fail-closed). **Nýr vörður `tools/audit-sms-sjalfvirkt.cjs`** (gervi-Supabase + gervi-Twilio, 35 atriði, mutation-prófaður): forskoðun gerir aðeins GET, slökkt = ekkert sent, eitt á númer, þak, pending, samhliða, afhent á meðan, uppruni/þak sms-send, textar samstilltir við 33. GET `/api/sms-sjalfvirkt` er alltaf þurr forskoðun.
- **2026-10-19 (API-leyndarmál úr vafranum á þjóninn — `29`/`176`/`240`/`19`/`33` + `email-send`/`kt-lookup`/`sms-send`, netvörður SAFE)** — úttektin 15.10 fann Resend-lykil (`resend_api_key`), já.is-lykil (`ja_is_api_key`) og Twilio sid/token/from (`sms_twilio_*`) í localStorage hverrar vélar; þau mega hvorki vera þar né í `app_settings` (anon-lykillinn les töfluna). Nú: `email-send` les `RESEND_API_KEY` EINGÖNGU úr env (`apiKey` í body er hent) og svarar GET með `{stillt}`; `kt-lookup` fékk já.is-varaleið á þjóni (`JA_IS_API_KEY`, valfrjáls, aðeins þegar Skatturinn finnur ekki kt, EKKI skrifuð í 30 daga skyndiminnið því hún ber enga stöðu/forráðamenn) og `?stada=1`; `sms-send.js` (nýtt) les `TWILIO_SID`/`TWILIO_TOKEN`/`TWILIO_FROM`, GET segir já/nei per breytu og `33` kallar á það (villur → `logProblem('sms_send_failed')`). Stillingar sýna aðeins „stillt á þjóni: já/nei“ og gömlu localStorage-gildin eru hreinsuð með `removeItem`. Reglur kt-lookup um Skattinn, skyndiminni og úttak eru óbreyttar (aðeins viðbót). **Nýr vörður `tools/audit-leyndarmal-vafri.cjs`** (kyrrstæður, grunnlína 0) fellur ef vafrakóði les/skrifar þessa lykla, sendir `apiKey` í póst eða kallar beint á api.twilio.com/api.resend.com/api.ja.is. Þjónn-env sem Agnar setur: `TWILIO_SID`, `TWILIO_TOKEN`, `TWILIO_FROM` (SMS) og valfrjálst `JA_IS_API_KEY`; `RESEND_API_KEY` er til.
- **2026-10-16 (viðbótarnetföng félags tengja Samskipti — `473`/`286`/`462` + `v_kunni_netfong` + brunaholf `/api/tengilidir`)** — Agnar bað um að geta sett inn fleiri netföng á félag svo póstsagan tengist. `v_kunni_netfong` hafði þrjár heimildir (fyrirtaeki.netfang, customers_base.netfang/contact_email) og las aldrei tengiliðina sem Tengiliðir-síðan tengdi við kennitölu: Heimaleiga átti 0 pósta í Samskiptum en sex starfsmenn tengda (46 póstar). Viewið les nú samþykktar `charlize_contacts`-raðir með kennitölu → customers_base, með þremur reglum svo viðbótin taki aldrei tengingu af neinum: aðeins nákvæmt netfang (aldrei lén), aðalnetfang félags ræður, og lén umsjónaraðila/banka (`umsjonar_len`, `v_thjonustulen`) eru útilokuð nema plús-netfang með kennitölu hússins. **Mælt fyrir/eftir:** 694 → 940 raðir, **0 horfnar**, 0 nýjar lénstengingar; Center Hótel óbreytt (210 póstar); 246–265 ms. Afturköllun í `sql/2026-10-16_v_kunni_netfong_vidbotarnetfong.sql`. **Viðmót:** `473` setur silfurplötu „+N" á Netfang-línu borðans (í sama tifi og borðinn, 462 SKREF) og stálspjald sem les úr viewinu sjálfu hvort hvert netfang TENGIST og segir af hverju ekki (bíður samþykkis / líka tengt öðru félagi / sameiginlegt lén). Skrif fara AÐEINS um brunaholf `/api/tengilidir` (eina hurðin, RLS án policies): GET `?kennitala`, `add`, `aftengja`. `286` fékk `SamskiptiPanel.endurnyja`. **Vörður:** `audit-vidbotarnetfong.cjs` — kóði (473 á undan 462, SKREF, endurnyja, kt-sía) + gögn (246 af 247 samþykktum viðbótarnetföngum í viewinu; 0 = RAUTT).
- **2026-10-14 (tveir rauðir gagnaverðir: T=S á sex félögum + vara 140 á legsteinalista — `165`/`vorur.js`)** — `audit-t-s-i` og `audit-eyddar-vorur` voru rauð. Fyrsti grunur var leki úr mæliskriftum (keepalive við lokun fer framhjá `context.route`, sannað — MAELINGAR.md kafli 17), en `audit_vernd` sýndi raunverulega vinnu: **(1)** í úttektum 12.–13.10. fjarlægðu tæknimenn tæki á 414, 463, 465, 660, 1142 og 1366, og reikningarnir (R-001125/1123/1151/1126/1156, 463 á vinnublaði R-001111) rukkuðu NÁKVÆMLEGA það sem stóð eftir — prófíll = reikningur = `arsskodun_report_facts` í öllum sex, flokk fyrir flokk. Aðeins afritið `arsskodun_customers[].equipment` sat hátt, af því `224` lækkar það aldrei (viljandi). **(2)** nafn vöru 140 („Skilti Flöt - Slökkvitæki - Sjálflýsandi -150x150mm", seld samdægurs á R-001152) fór á `sala.deleted_product_names` 13.10. kl. 15:02 — líklegast eyðing tvítaks (id 441 vantar), og legsteinninn er á NAFNI. **Gögn:** afrit í `backup_20261014_ts_s_vara140` (RLS á), S sett = T fyrir félögin sex og nafnið tekið af listanum, bæði um `app_settings_merge`. **Kóði:** `165` `afritEftirUttekt` lætur afritið fylgja úttekt eftir að reikningur er vistaður — aðeins ef HVERT virkt tæki var þjónustað (ekkert „Sleppa"), öll hanga á `fyrirtaeki_id` og `equipment_manual` er ekki sett; reikningurinn sjálfur ósnertur, og skrefið kemur á eftir prentglugganum (netvörður: hvert kall á undan `window.open` eykur líkur á að hann sé hindraður). Netvörður (SAFE) fann líka að `app_settings_merge` eyðir aldrei lykli: `224` sendi aðeins flokka með tæki, svo flokkur sem hvarf af prófílnum sat eftir í S, og gamlir hópalyklar (`slt/bsl/rs` — Pitstop 543) hefðu tvítalið. Bæði `165` og `224` senda nú alla fínflokka (0 líka) og setja gamla hópalykla á `null` (eqGroups tekur þá fram yfir fínflokkana ef þeir eru `!= null`). `vorur.js` leggur legstein aðeins ef eyðingin tók röð (`.select('id')`) og engin önnur röð ber nafnið. **Verðir:** kóða-leggur `audit-t-s-i` festir skilyrðin fjögur í 165 (rautt ef `!==` verður `>`), kóða-leggur `audit-eyddar-vorur` festir skilyrðið í vorur.js. vm-próf á `afritEftirUttekt`: allt þjónustað → S=T; einu sleppt / handvirk tala / nafna-tæki / tómur prófíll → ekkert vistað. **Sama lota, eftirhreytur #923:** Berjarimi 1-7 (#481) fékk tengiliðinn „Margrét Sveinbjörnsdóttir" aftur — vistun 05.10. kl. 13:51 bætti við netfangi en skrifaði `tengiliður: ""` (mjói Breyta-glugginn sem #923 lagaði). `audit_vernd` yfir öll félög: þetta var EINA félagið sem missti tengilið þannig; netfangið stendur, afrit í `backup_20261014_berjarimi_481`.
- **2026-10-14 (framhald #921: SÝNILEGI „Breyta"-takkinn, ⚑ og sameining á mjóum lista — `rest-samnyting`/`00-legacy`/`431`/`157`/`14`)** — variant-greining eftir #921 fann sama mynstur víðar, og netvörður staðfesti að sýnilegi „Breyta"-takkinn á prófílnum fer EKKI í `14` heldur í `00-legacy openEditModal` (krókur í capture-fasa). **Mælt í vafra á master** (prófíll opnaður eins og úr POS-leit, `_openCompanySafe`, mjór listi, skrif hleruð): (1) smellur á Breyta → Vista sendi `tengiliður:""` á 193 þar sem grunnurinn segir „Melissa" — af því að `rest-samnyting` svaraði `select('*').eq('id')` úr 12 súlna listanum (`dalkar('*')` er null, svo „vantar dálk"-vörnin keyrði aldrei); (2) ⚑ í Allir viðskiptavinir á 1463, sem ER flaggað með nótu, sýndist óflaggað og skrifaði `review_note:null` yfir „Cowork: sala með akstur/skýrslu/yfirferð"; (3) `157 doMerge` las `customer_base_id` úr mjórri röð og sleppti skjala- og beiðnaflutningi hljóðlaust (af kóða). Glugginn var lengri en #921 gerði ráð fyrir: `_openCompanySafe` og 157 kalla aldrei `Companies.load()`. **Skaði í gögnum:** fullt afrit frá 08.08 (1.433 raðir) sýnir aðeins EITT félag sem missti tengilið síðan — Berjarimi 1-7 (#481, „Margrét Sveinbjörnsdóttir"), og þar var unnið í félaginu 10.09 (`backup_20260910_berjarimi`), svo óvíst er hvort það var þessi villa. Engu breytt í gögnum. **Lagað:** `rest-samnyting` svarar `*` aðeins úr minni þegar röðin ber `discount_tier_id`+`status` (SYND-röð 451 undanskilin — hún er ekki í grunninum); `00-legacy` sendir aðeins reiti sem notandinn breytti, nafnið líka (gömul mynd færði annars endurnefningu af annarri vél til baka), og skrifar ekkert ef engu var breytt; `431` breikkar mjóan lista EINU SINNI í bakgrunni (idle eftir 8 s, ~1 MB, 2 síður, engar langar tasks — mælt), aðeins súlur sem vantar lagðar á SÖMU hlutina; `157` les `review_flag/review_note` og báðar sameiningarraðir ferskar (náist þær ekki er hætt án þess að nokkuð sé skrifað — `logProblem` + skilaboð); `14` geymir upprunalegan onclick/texta takkans einu sinni (netvörður mældi „Nýtt fyrirtæki" dauðan eftir tvö openEdit-köll). **Mælt á grein:** Breyta sýnir „Melissa", Vista án breytinga skrifar ekkert og breyttur sími sendir aðeins `{simi}` — bæði með mjóan lista (3,5 s eftir ræsingu, rest-samnyting fer á netið) og breiðan (25 s); ⚑ á 1463 skrifar `review_flag:false` og heldur nótunni; „Nýtt fyrirtæki" heldur `submitNew()`. **Vörður:** `audit-uttekt-afslattarhopur.cjs` fékk hluta D (rest-samnyting keyrð í vm: mjó röð → 1 netkall, breið → 0) og E (00-legacy og 157 með regex; breikkun 431 keyrð í vm — ein sókn, sömu hlutir, staðbundin gildi ósnert, SYND ósnert, bilun endurreynd; prófun netvarðar) — RAUÐUR á master (5 ný brot), GRÆNN hér, og keyrir í CI. Netvörður: SAFE.
- **2026-10-14 (úttekt án hópafsláttar + Vista sem þurrkaði reiti — `129`/`431`/`14`, netvörður CUTS-A-WIRE → skilyrði A/B/C)** — fannst í úttekt með agentum. `114` fyllir 12 leitarsúlur í TÓMAN `Companies.list`, og sjálfgefinn hand-hamur `431` hleypti `select('*')` aldrei í gegn eftir það: listinn hélst **mjór alla lotuna** þegar ræst var á öðru borði en Ársskoðun. Þrennt fylgdi: (1) `129` las `discount_tier_id` = undefined, geymdi tier=null, og úttektartaflan sem `165` les í reikninginn sýndi **Center Hótel 192 á 160.878 kr í stað 145.931 kr** (mælt í vafra: ræst á #verkbord, master vs grein); (2) `14` fyllti breytingarformið úr mjóu röðinni og Vista skrifaði `tengiliður: ""` yfir „Melissa", `athugasemdir: ""` og `skyrsla_med_krofu: true` (mælt á 193 með hleruðum skrifum og **beinu kalli á `Companies.openEdit`** — sýnilegi „Breyta"-takkinn á prófílnum fer EKKI þangað: `00-legacy.js:2829` grípur hann í capture-fasa og opnar `openEditModal`, sem netvörður og ég mældum sitt í hvoru lagi. Sá gluggi skrifar líka `tengiliður: ""` á prófíl sem er opnaður úr POS-leit, af því að `rest-samnyting` svarar `select('*')` úr mjóa listanum — lagað í næstu lotu, ekki hér); (3) Ársskoðun (`153`) sýndi aðrar tölur eftir því hvar ræst var — 413/121/205/69/38/55 í stað 412/120/204/68/36/53 + „Endurheimt 4". **Ekkert tjón varð:** síðasta úttekt Center Hotels (R-000852, 31.08.) ber afsláttinn, og gagnavörðurinn staðfestir 23 af 23 línum. **Lagað:** `129` sækir hópinn beint á mjórri röð, kallar `logProblem('uttekt_tier_saekja_brast')` og setur EKKERT í skyndiminni ef sókn bregst, og taflan fær gráa línu „Afsláttarhópur náðist ekki" (einn reitur, svo `165 scrapeCostRows` tekur hana ekki); `431` telur mjóan lista ekki fullan (hlutfall, ekki `[0]` — `_primeCompany` getur sett eina breiða röð fremst) í hand- og af-ham, og `_listiHeil` krefst breiðs lista; `14` sækir ferska röð, sendir ekki reiti sem röðin bar ekki og notandinn snerti ekki, og **virkjar Vista við hverja opnun** — vel heppnuð vistun skildi takkann eftir `disabled`, svo næsta fyrirtæki í sömu lotu varð óvistanlegt (mælt á master og grein; ALLTAF LEYFA VISTUN). **Ársskoðun:** nýju tölurnar eru NÁKVÆMLEGA þær sem master sýnir í dag þegar ræst er beint á Ársskoðun (mælt: flögur og raðir 1175/391/261 eins) — sýnin verður óháð upphafsborði, engin regla breytt. **Verðir:** `audit-uttekt-afslattarhopur.cjs` keyrir raunverulegu föllin úr 129/431 í Node vm (án nets, keyrir í CI) — **rautt á master (16 brot), grænt á grein**; `audit-uttekt-afslattarhopur-gogn.cjs` les úttektir hópfélaga og krefst „afsl." í hverri Hleðslu/Yfirferðar/Nýtt-línu, og er rautt ef RLS skilar engum hópfélögum (gildran „tómt svar úr RLS"). Gildran sem leyfði þetta: `audit-textatap` undanskilur `114` á skráarstigi („vörður á skrá í stað atriðis", MAELINGAR.md).
- **2026-10-11 (`audit-t-s-i` RAUTT → GRÆNT — tækjatölur sannreyndar á PDF-unum sjálfum)** — tvö ný brot: Álfaborg (#661) prófíll 14 / skýrsla 16, og Iceland Comfort Apartments (#1488) prófíll 5 / skýrsla 15. **Gildran sem ég gekk næstum í:** „tvær heimildir" voru ein — `arsskodun_customers.equipment` reyndist STAFRÉTT afrit af `arsskodun_report_facts`, svo samhljómurinn sannaði ekkert. Ég bjó því ekki til tæki út á þáttað gildi heldur **sótti skýrslurnar af Drive og las þær**: Álfaborg (skjal 2198, des. 2024, undirritað Þórður S) segir „léttvatn 6-9 ltr. Fjöldi: 6" — innflutningurinn hafði búið til fjögur, í samfelldri raðnúmeraröð (AE20260626B-00009…00022), svo ekkert hafði verið fært né eytt. Hamraborg 7 (skjal 495, júní 2025) segir „12 · Co2 5 kg: 1 · Brunaslöngur: 2" = 15, og **reikningur R-000712 (07.08.2026) rukkaði nákvæmlega þá samsetningu** — þriðja, óháða heimildin. Skjal 1788, sem þáttaðist í 5 tæki og hafði ruglað mælinguna, er ÞEGAR merkt `is_duplicate`. **Leiðrétt:** Álfaborg +2 léttvatn (16); Hamraborg 7 — TMP-XSNH9T (varð til 24.09., úttektardegi jarðhæðarinnar, og er ekki í skýrslu hússins) fært á Eldsali #1851, fjórar raðir hússins fengu aftur réttan úttektardag 07.08.2026 í stað 24.09., húsið fyllt í 15 og jarðhæðin í 5 skv. R-001109. Afrit: `backup_20261010_alfaborg_661`, `backup_20261011_hamraborg7`. Hver ný röð ber heimildina í `notes`. Mál #1195 uppfært — spurningin „hvaða fimm tæki eru Eldsala" svaraðist úr skjölunum, ekki ágiskun. Eftir stendur EITT rautt: `audit-payday-samraeming` T5:R-001018 (Kötlufell 9, 59.632 kr bakfærð án nýs reiknings) — mál #1151 bíður ákvörðunar Agnars, ekki lagfæringar.
- **2026-10-11 (`audit-payday-samraeming` RAUTT → GRÆNT — Kötlufell 9 var ákvörðun, ekki villa)** — síðasta rauða atriðið í netinu var `T5:R-001018`: R-001018 (59.632 kr, 24.09.) bakfærð með R-001092 06.10. án nýs reiknings. Vörðurinn gat ekki dæmt það sjálfur — svarið lá hjá Agnari, og hann svaraði máli **#1151**: „Þessi reikningur er bara dauður. Þau voru hætt í þjónustu." **Endurmælt áður en kvittað var** (regla 2 í `samthykktir`-agentinum: endurmældu forsendurnar, trúðu ekki málinu): `fyrirtaeki` 837 „Kötlufell 9, húsfélag" er `er_i_thjonustu = false` með borðann „hættir í þjónustu", og engin önnur sala er á félagið 2026. Mælingin styður svarið, svo frávikið er kvittað með hans ástæðu — sama mynd og `T5:R-001052` (Furugrund 66). **Um leið** sagði vörðurinn sjálfur að `T5:R-000728` (Eclipse, mál #984) væri ekki lengur frávik; mælt: R-000728 var kreditfærð með R-000937 og í staðinn kom R-000940 (873.646 kr, greidd 02.10.) — frávikið leystist eins og það átti að gera, svo kvittunin fór út. Netið: **102 af 102 GRÆN**, ekkert rautt eftir.
- **2026-10-12 (skannaði tækið, fékk tölu sem er ekki til)** — Agnar: „ég get ekki neinstaðar leitað upp QR-tækjamerkingarnar eins og TMP-PZ22AK fyrir Armar" og „þessi skannatakki … er bara að leita af vörunúmerum en ekki tækjum". Mælt: skanninn (`js/pos.js` `scanQr`) leitaði RÉTT að tækjum — en aðeins í `uttaeki` og aðeins með NÁKVÆMU `eq`. TMP-kóðar sem verða til á söluborðinu lenda í `verklidur` og fá ENGA `uttaeki`-röð: **1.123 slíkir kóðar eru til, allir einkvæmir, og `eq` á `uttaeki` fann ENGAN þeirra.** **Verra:** fyndist kóðinn ekki bætti skanninn samt þegjandi við línu `Þjónusta · 8.900 kr`, og fyndist hann þá `Áfylling · <type> <size> · 8.900 kr`. **8.900 er ekki til sem verð í `vorur`** — raunverðin eru CO₂ 100 gr 150 · CO₂ 2 kg 3.400 · CO₂ 5 kg 6.900 · Léttvatn 6L hleðsla 6.782 · Duft 12 kg 9.597. Talan var skálduð og fór í körfuna. **Lagað** með nýju patchi `459-skanna-taeki-kunni`: skönnun er nú UPPFLETTING (bæði `uttaeki` og `verklidur`+`verkbeidnir`, nákvæmt svo hlutaleit), spjaldið sýnir viðskiptavininn og hvað tækið er, og verð kemur ÚR verðskránni — passi fleiri en ein þjónusta (hleðsla vs yfirferð) velur Agnar sjálfur, og passi engin verður ENGIN lína til. Afgreiðslu-leitin (78) grípur nú líka raðnúmer; 26 TMP-kóðar sitja á virku verki og 1.097 á sóttu/eyddu, þeir síðarnefndu um nýja `runLookup`-grein. **Tveir verðir komu við sögu:** `audit-utgafumerki` stöðvaði ýtingu þar til `?v` var hækkað, og `audit-daudar-siur` varð rautt á `verklidur.verkbeidnir` — sem er VENSL, ekki dálkur. Þáttarinn felldi sviga-innihaldið burt en skildi nafnið eftir, svo fyrirspurn sem skilar HTTP 200 mældist dauð. Lagað í þáttaranum (nafnið fer líka), stökkbreytt prófun: gervi-dálkur → exit 1, óbreytt → exit 0, og hann skoðar enn 4.770 dálkvísanir í 105 töflum. **Árekstur sem fannst í prófun:** `140-shelf-dropdown` leitar að `[onclick]` sem passar við `Counter.select(<id>)` og telur hvern slíkan hnút vera verkspjald — það hengdi G1–G40 hilluvalið INN Í nýja „Opna verkið"-takkann. Takkinn notar því `data-`-merki og hlustara, ekki inline-onclick.
- **2026-10-11 (`audit-reikningstexti` hluti 2 — vörðurinn horfði aðeins fram á við)** — þegar Agnar sagði „allllldreiii setja svona texta á reikningana" hreinsaði ég `athugasemdir` á tíu sölum og smíðaði vörð sem stöðvar ÓSENDAR kröfur með innri texta. Ég sagði honum að textinn væri farinn. **Hann var farinn úr gagnagrunninum — hann var kominn til viðskiptavina.** Reitirnir voru hreinsaðir EFTIR að reikningarnir fóru, og `solur.athugasemdir` má breyta eftir á, svo gagnagrunnurinn man ekki hvað stóð á blaðinu. **Payday-spegillinn man það** — `description` geymir textann eins og hann FÓR. Mælt 11.10.2026 á 260 Payday-lýsingum: **þrír raunverulegir reikningar fóru út 09.10.** — R-001117 (Sjúkraþjálfun Selfoss: nafn vélarinnar, kennitala og saga fyrri eigenda — sá sem Agnar sá), R-001109 (Eldsalir: „Endurútgáfa R-001029 … skv. beiðni Heimaleigu" — okkar reikningsnúmer og nafn annars félags á blaði Eldsala) og tveir prufureikningar frá 14.07. Ég vissi um EINN af þremur. **Lærdómurinn:** vörður sem ver aðeins það sem á eftir að gerast mælir ekki hvort skaðinn sé þegar skeður, og þá heldur sá sem smíðaði hann að hann sé búinn að laga málið. Vörðurinn fékk því **hluta 2**: hann les Payday-lýsingarnar, ber þær við `FARID_UT` (fjögur þekkt tilvik með því sem stóð) og verður RAUÐUR á nýjum. Stökkbreytt prófun: taka 393 úr kvittunum → exit 1; setja til baka → exit 0. Þrjú ný mynstur bættust við, öll MÆLD á blöðunum sem fóru: `Endurútgáfa R-\d`, `skv. beiðni <Hástafur>`, `ástæða:`. **Mörkin sem voru dregin:** tilboðsnúmer (T26005 á R-001110) MÁ standa — viðskiptavinurinn fékk það skjal sjálfur. Bannið nær að því sem kúnninn getur ekki þekkt: okkar reikningsnúmer, málsnúmer, nafn vélarinnar, saga eða kennitala annarra félaga.
- **2026-10-09 (innri texti á reikningi — nýr vörður `tools/audit-reikningstexti.cjs`)** — Agnar sendi skjáskot af reikningi til Bíll.is þar sem þetta stóð sem „Vegna"-lína: „Drög stofnuð 09.10.2026 (Claude) — mál #1175 … ÓSENT — Agnar fer yfir og sendir". Svar hans: „allllldreiii setja svona texta á reikningana". **Rótin:** `solur.athugasemdir` PRENTAST (`vegnaLine()` í `233-uttekt-pdf-autosave.js` → Vegna-lína á PDF; `hreinsaNotu()` í `netlify/functions/payday-push.cjs` → `description` á Payday-kröfunni), en `krafa_note` er innri reiturinn. Reglan var ÞEGAR í minninu (`feedback_innri_texti_krafa_note`) og stöðvaði ekkert — sbr. VERKLAG: „Tilmæli duga ekki." **Kostnaður:** sex reikningar báru slíkan texta og **R-001117 (Sjúkraþjálfun Selfoss) var þegar farinn** til viðskiptavinar með kennitölu fyrri eigenda og innra málsnúmeri á blaðinu; það varð ekki tekið til baka. **Lagað:** texti fluttur í `krafa_note` á R-001109/110/111/112/113/114/115/116/117 og R-000228; `athugasemdir` tómt eða viðskiptavina-texti einn. **Vörður:** umfang eru AÐEINS sendanlegar sölur (`greitt_med='reikningur'`, ógreidd, engin send-merki, ekki void) — 13 kortagreiddar sölur bera sögulegan texta og fara aldrei út; vörður sem vælir um þær yrði þaggaður (gildra 10). Tvær villur í verðinum sjálfum fundust við prófun og voru lagaðar áður en honum var treyst: (a) `status` vantaði í `select` svo void-sían sprakk aldrei og hann varð rauður á R-000698, ógildri sölu; (b) `fetch` skilaði réttu svari en hrundi á leiðinni út (libuv `UV_HANDLE_CLOSING`, Node 24/Windows) svo exit-kóði varð **127 á GRÆNNI niðurstöðu** — skipt í `node:https` með `Connection: close`. Stökkbreytingapróf: innri texti settur á R-001113 → RAUTT, fjarlægður → GRÆNT. **Viðmót:** ℹ-takki í Kröfu yfirliti (`166`) opnar skýringarglugga á `krafa_note`; hausinn segir „innri nóta, fer ALDREI á reikninginn". `audit-all` 102 verðir.
- **2026-10-08 (SV-merki í sendingargluggum — `254` VÖRÐUÐ skrá + 20 skrár, AÐEINS birting)** — Agnar: „setja pínulítið nr í sendingarglugga svo maður geti fundið rétta gluggann til að breyta síðar“. Hver sendileið á númer SV-01 … SV-27 í Svar-stöð (447/447a). `compose(o)` í 254 birtir `o.kodi` í HAUS gluggans (`:148`) — sendingin les aðeins `#_rs-from/#_rs-to/#_rs-subj/#_rs-body/._rs-att-choice`, svo merkið nær aldrei í efni, meginmál, viðhengi, PDF eða Payday. `kodi` er hvergi dreift (appSend hvítlistar reiti). Netvörður SAFE; audit-all 96/98, sömu 2 gagnarauðu (Kötlufell 9 T5:R-001018, T=S 1488/661).
- **2026-09-23 (skuggahluturinn í `153` — VÖRÐUÐ skrá; „sumir vilja ekkert virkjast aftur eða óvirkjast")** — `_cache.byId` var byggt (`:397`) úr `allCompanies`, en `_cache.list` skilar **nýjum hlut per fyrirtæki** (`return { ...c, _ars, … }` í `loadAll`). Taflan teiknar úr `list`; hver einasti raðar-hnappur les `byId`. Þeir unnu því á sitt hvorum hlutnum. **Mælt á lifandi borði:** smellur á „↩ Virkja aftur" vistaði rétt á þjóninum (`ekki_sleppt` flakkaði true↔false við hvern smell, staðfest í `app_settings`) en merkið á röðinni breyttist ALDREI — líka þótt taflan væri rifin niður og byggð aftur (nýtt `tbody`, nýr hnappur) — og `cur` var lesið af skuggahlutnum, svo næsti smellur gat skrifað sama gildið aftur. `byId` vísar nú á teiknuðu hlutina (fyrirtæki utan borðsins halda sínum stað í kortinu). Ferðanótan slapp aðeins af því að hún skrifaði handvirkt í BÁÐA (`:2775–2776`) — sú lína var plástur á þessa rót. **Lærdómur:** hlutur sem tvær leiðir lesa verður að vera EINN hlutur; annars lýgur viðmótið þótt gögnin séu rétt. Engin breyting á reglum, talningu né skrifum. Sannreynt gegnum viðmótið fram og til baka, prófgögn skilin eftir óbreytt.
- **2026-09-23 (🟡 Slepptir = hrein bakstaða — `153`, sían sjálf)** — flagan taldi 132; **mælt:** 36 þeirra hafði Agnar sjálfur virkjað aftur (`ekki_sleppt`) og 5 eru afskráð félög (`fyrirtaekjaskra_stada`, sama heimild og ⛔-merkið í `380`). Hráa reglan frá 2026-08-17 (stjórnborðið) er nú á rofa: sjálfgefið sýnir sýnin það sem raunverulega er eftir að fara í (91), og „↩ sýna líka 41 undanskilda" í undirlínunni skilar hráu reglunni óbreyttri (`state.skipRaw`, staðbundið útlitsval). `countByStatus` keyrir sömu síu, svo flagan, súlan í mánaðastrimlinum og listinn geta ekki rekið í sundur. Afskráningin er AÐEINS lesin — engu breytt í gögnum, ekkert falið annars staðar, enginn tekinn úr þjónustu.
- **2026-09-23 (hopp við endurteikningu — `153` `render()`, AÐEINS skrunstaða)** — endurheimt í sama tifi (23.09, sjá að neðan) dugði ekki: **mælt** 2.200 → 2.959 px (759 px hopp) við EINA endurteikningu, innihaldshæð datt 4.705 → 3.967 px á meðan. Orsökin er ásynkrón — `187/267` sprauta árs-dálkum og akstur-merkjum inn EFTIR teikninguna. Skrunstaðan er nú sett aftur í þremur skrefum (rAF · 180 ms · 420 ms) og **hætt um leið og notandinn snertir skrunið sjálfur** (wheel/touch/keydown/mousedown), svo þetta togi aldrei á móti honum; `overflow-anchor:none` á `#ars-main`/`#view-arsskodun` (í `394`) slekkur á sjálfvirku akkeri vafrans. Mælt eftir á: **0 px** á 1.400 px og 412 px breidd, og notandi sem skrunar sjálfur heldur sínum stað.
- **2026-09-21 (afköst — 153 backgroundRefresh, VÖRÐUÐ skrá)** — endursókn alls mengisins (45 netköll) við hverja ferð til baka á Ársskoðun er nú SLEPPT í allt að 60 s ef ENGIN skrift fór úr flipanum síðan síðast (`RestSamnyting.skrif()` telur hverja skrift á Supabase — líka rpc/AppSettings — og á okkar eigin `/api/`-föll). Var eitthvað vistað → sótt strax eins og áður; sé lagið óvirkt gildir gamla 8 s reglan. Engin breyting á `loadAll`, „tilbúið"-rökum, talningu né skrifum. Afleiðing sem þarf að vita: breytingar ANNARRA véla sjást í versta falli 60 s seinna á lista sem þegar er opinn (áður 8 s).
- **2026-09-21 (gagnaverðir: 4 rauðir → 1)** — (1) `audit-payday-samraeming`: `T3:R-000418` → `T2:R-000418` í KVITTAD; frávikið skipti um flokk þegar Agnar hreinsaði rangt greiðslumerki 20.09, ákvörðun hans stendur í `krafa_note` („leyfa þessu að vera", endurrukkað sem R-000717). (2) `audit-kredit-tenging` ÞRENGDUR, grunnlína ÓBREYTT (2): kreditfærsla á walk-in móður (kt 999999-9999) fellir ekki — þar er ekkert fyrirtæki sem mínusinn gæti vantað á; talin og nafngreind í græna svarinu (R-000951 prufa, R-000959 Ármann). (3) `audit-t-s-i`: #228 Stjörnusól 3→2, #482 Ölfusborgir 42→39, #697 Grasnytjar 12→15 — `arsskodun_customers[fid].equipment` leiðrétt að því sem FJÓRAR heimildir sögðu samhljóða (uttaeki per tegund · arsskodun_report_facts 2026 · reikningslínur R-000966/977/976 · engin mótsögn); fyrri gildi geymd í `_leidrett_20260921` á hverri færslu. Ekkert rukkað eftir á. (4) `audit-solu-id` er ENN RAUÐUR af réttri ástæðu: R-000972 (10.540 kr) og R-000957 (1.426 kr) eru CO₂-drög „greitt síðar" á walk-in — mál #1076 og #1077 á borðinu (Samþykkja) bíða svars Agnars.
- **2026-09-23 (stöðugt viðmót — VÖRÐUÐU skrárnar 153 og 187)** — AÐEINS teiknun, engin breyting á rökum: hvaða ár er grænt, hvað telst skoðað, talningar og skrif eru ÓSNERTIN. (1) `187-inservice-row-reports.js`: hleðslararnir fimm rifu ÖLL árs-reitina út (mælt á lifandi: 201 hnútar) og byggðu þá aftur — sjö staðir í skránni gerðu þetta, svo taflan mjókkaði á meðan og dálkarnir hoppuðu. Nú EIN samandregin endurbygging (60 ms gluggi, `endurbyggjaArsreiti()`) og reitirnir uppfærðir Á STAÐNUM: sami `<td>`-hnútur, `innerHTML` aðeins snert þegar innihaldið breytist, enginn hnútur fjarlægður. (2) `153-arsskodun.js` `render()`: skrunstaða (líka lárétta skrunið í `._ars-tblscroll` á síma) og fókus í HVAÐA reit sem er (ferðanóta, mánuður, leit) endurheimt í SAMA tifi og teikningin — áður var aðeins `#_ars-search` varinn. (3) `153`: bakgrunns-teikning bíður meðan notandi skrifar (`erAdSkrifa()`) og keyrir strax við `focusout`. (4) `153` `loadAll()`: samtíma kallarar (190 Þjónustuverkstæði · 304 Fjármál-LIVE · `show()`) deila EINNI sókn; kallari eftir lok fær ferska hleðslu eins og áður. **Sönnun:** fingrafar allra árs-reita (klasar + texti, 50 raðir) tekið á lifandi FYRIR og EFTIR — sama hash.
- **2026-09-21 (afköst — leti-hleðsla í 187, VÖRÐUÐ skrá)** — hleðslararnir fimm (`loadLoc/loadFc/loadInv/loadPairs/loadReik`, ~12 REST-köll) fóru af stað 0,6–0,9 s eftir hverja síðuhleðslu á ÖLLUM síðum. Nú vekur `process()` þá þegar `tr._ars-row` er til í DOM, og `yearInfo()/isKlarad()` vekja þá eins og áður. Bakslag ef hleðslari bregst: frjálst fyrstu 6 s, svo á 20 s fresti. Nýr atburður `irr-gogn` þegar gögn lenda → `317` (Bílstjóri) endurteiknar perurnar. **Rökin sjálf (yearInfo, „tilbúið", litir) ÓSNERT.** Sönnun: fingrafar allra árs-reita á Ársskoðun (klasar + texti, 50 raðir) tekið fyrir og eftir á lifandi síðu — sjá lotuskýrslu.
- **2026-09-21 (afköst + ártöl)** — `153-arsskodun.js`: AÐEINS birting í prentlista — árs-haus og árs-reitir lesa nú `InserviceRowReports.YEARS` (rúllandi, sama og skjárinn) í stað harðkóðaðs 2023–2026; engin breyting á „tilbúið"-rökum, talningu né skrifum. Utan varðaðra leiða: `304` sækir ekki lengur allt Ársskoðunar-mengið 20 s eftir hverja síðuhleðslu (notar nýsótt mengi / sleppir ef talan á þjóni er < 25 mín), `85` samnýtir samtíma `load()` með kynslóðavörn (hermipróf 6/6), `177` les sýnina `v_uttaeki_i_notkun` (borið saman: 636=636 nöfn, 637=637 auðkenni) með gömlu skönnunina sem varaleið. Verðir: audit-all grænt.
- **2026‑09‑21** — **Tvær leiðir að tvírukkun í Payday-sendingunni lokaðar (`payday-push.cjs` vörðuð leið + `166` + nýr vörður `audit-payday-tvirukkun`).**
  Allsherjarúttektin (docs/UTTEKT-20260921.html) fann: (1) `await markSaleInvoiced(...)` — svarið var ALDREI lesið. Mistækist sú
  eina skrift var krafan komin í Payday og í heimabanka kúnnans, en salan sat áfram í „Ósendar" með ✓ á skjánum og fór aftur
  daginn eftir. (2) „þegar send?" var lesið efst en merkið skrifað mörgum sekúndum síðar án skilyrðis — tvær vélar, eða
  fjöldasending + stakur smellur, gátu báðar stofnað reikning fyrir sömu sölu. (3) `166`: takkinn var virkur á meðan
  sendiglugginn var opinn — tvísmellur opnaði tvo glugga.
  **Varnirnar (engin vörn fjarlægð, aðeins bætt við):** `takaFra()` — skilyrt PATCH á nýja dálkinn `solur.krafa_sendir_at`
  (`dk_invoice_id is null`, `invoiced_at is null`, frátekt laus eða eldri en 3 mín, `return=representation`) ÁÐUR en Payday er
  snert; 0 raðir → `409 gate:'sending'`. Frátektin er losuð á öllum villuleiðum og hreinsuð við merkingu. `markSaleInvoiced`
  skilar `{ok, villa}` eftir allt að 3 tilraunir; bregðist hún → `skraWritebackBrast` (app_problems `payday_writeback_brast`,
  fingrafar per sölu, engin kt) + `502 gate:'writeback'` með „EKKI senda aftur", og gáttin `writebackBrast()` efst stöðvar
  endursendingu sömu sölu þar til villunni er lokað. `166` óvirkjar takkann áður en glugginn opnast.
  **Prófað:** gervinet, 10/10 (PATCH bilar 3× · 0 raðir · tekst · skráning án kt · gáttin finnur/finnur ekki · frátekt
  tekst/hafnað/HTTP-villa · losun · merking hreinsar frátekt); skilyrta slóðin keyrð gegn RAUNGRUNNI á þegar sendri sölu
  (R-000971) → 200 með `[]`, engin breyting. Í viðmóti með hleruðu neti: tvísmellur → einn gluggi; `gate:writeback`
  → villutexti á skjá, ein beiðni. `audit-payday-xml-skraning` uppfærður (krefst nú að svarið sé lesið).
  Óleyst: engin — en `--static` telur nú 30 verði.
- **2026‑09‑17** — **Samþykkt vinnublöð sem enduðu aldrei í kröfu: 270.654 kr án vsk þögul síðan 13.09**
  (`audit-vinnublad-an-solu`, GRUNNLÍNA 0). Agnar spurði af hverju Grasnytjar ehf Hjarðarbóli hefði ekki farið
  í kröfu. Blaðið var samþykkt af honum sjálfum 13.09 kl. 16:01 og merkt klárað — en engin sala var til. Sama
  átti við um Ölfusborgir (154.178) og Hraunbæ 64 (32.664), öll samþykkt sama dag.
  **Orsökin er ekki gleymska:** „✓ Samþykkja" skrifar aðeins `stada` og `samthykkt_at` á `sara_yfirferd`
  (`368:2412`) og tilkynningin segir sjálf „Sara MÁ klára skýrslu og reikning". Samþykktin er LEYFI, ekki
  aðgerð — ekkert býr til sölu og ekkert minnti á það. „Merkja klárað" setur bara `stada=klarad` og býr heldur
  ekkert til, svo staðan gat sagt „búið" án þess að króna hefði verið rukkuð.
  Vörðurinn ber hvert blað með `samthykkt_at` saman við sölur viðskiptavinarins í 30 daga glugga (rúmur
  viljandi, því salan er stundum stofnuð á undan). Blað sem á EKKI að rukka fær `stada=hafnad` — grunnlínan
  má aldrei hækka.


- **2026‑09‑16** — **Kortið datt út alls staðar: OSM lokaði á appið og blokkin kemur sem MYND með stöðu 200 (`155`, `161`×2, `178`, `219`, `268`, `newfeatures.js` + nýr vörður).**
  Agnar sendi skjámynd af tómum kortum: „403 · Access blocked — App is not following the tile usage policy of
  OpenStreetMap's volunteer-run servers". Ekkert kall féll, ekkert log sagði frá og enginn vörður sá neitt, því OSM
  skilar blokkinni sem PNG með stöðu **200**. Sannreynt með því að sækja tvö ólík hnit og slóð án undirléns: sama
  6,8 kB myndin í öllum tilvikum — blokk, ekki bilun. Sjö kóðastaðir báðu um `{s}.tile.openstreetmap.org`, sem er
  bæði úrelt undirlénsform og bönnuð fjöldanotkun á sjálfboðaliðaþjónum. **Fyrri tilraunin var CARTO** (79ef524):
  flísar komu með stöðu 200, 12 af 12 hlóðust, tölurnar litu vel út — og á skjámynd af appinu stóð „API KEY REQUIRED"
  þvert yfir kortið. Þaðan kemur reglan sem stendur nú í haus varðarins: **flísabreyting telst ekki prófuð fyrr en
  kortið hefur verið SKOÐAÐ, ekki bara talið.** **Niðurstaða: Esri World Street Map** — enginn lykill, íslensk
  örnefni; prófað lifandi í z12, z15, z17 (Hafnarfjörður) og z18 (Reykjavík), allar flísar, engin villa.
  Hnitaleitin var ÓSNERT: Nominatim fer gegnum okkar eigið `/api/geocode` (réttur User-Agent + skyndiminni) og
  svaraði 200 í lifandi prófi. **Vörður:** `audit-kort-flisar.cjs` (grunnlína 0, kyrrstæður svo hann keyri í
  pre-push) fellur á OSM-, wmflabs- og CARTO-slóðum. Landmælingar Íslands bjóða aðeins EPSG:3057 í sínu WMTS
  (`gis.lmi.is/mapcache`), svo opinbera íslenska kortið krefst Proj4-vörpunar í Leaflet — óunnið.
- **2026‑09‑15 (kvöld)** — **Búðarsala parast ekki lengur sem úttekt þótt reikningsskjalið komi óstimplað úr appinu (gagnagrunnur + `audit-para-tegund`).**
  `audit-para-tegund` varð rauður (2 > 0: par 1564 R-000941, par 1565 R-000944), og færslan hér fyrir neðan skráði hann
  sem „2 pörun frá 01.09-triggernum". Raunumfangið var **7 pör**, þar af 2 merkt `klarad`: Pitstop #543 og
  Colas-Gullhella #218 töldust „done" í `v_stadur_yfirlit` út á búðarsölu. **Rótin er ekki triggerinn frá 01.09** heldur
  `brunaholf/netlify/functions/uttekt-upload.js`: reikningur úr appinu vistast án `vidskiptategund`, en hinar
  innlestrarleiðirnar stimpla hana (`_spine.js` `vidskiptategundSkjals`). Triggerinn las tómt sem „óvisst", sem má
  parast, og tegundin barst síðar. Vörðurinn las aðeins tegund skjalsins og sá ekki fimm óstimpluð. **Lagað í
  gagnagrunni** (ein DO-blokk, prufukeyrð fyrst í afturkallaðri færslu; `sql/2026-09-15_para_tegund_erfd.sql`):
  `trg_customer_documents_erfa_tegund` erfir tegund sölunnar við vistun og kastar aldrei; `auto_pair_customer_document()`
  losar reikning úr pari af rangri tegund þegar tegundin breytist og hlustar nú á `vidskiptategund`; 34 skjöl stimpluð og
  7 pör losuð með UPDATE (engu eytt, afrit í `audit_vernd`). **Sannreynt:** T1–T5 í afturkölluðu færslunni (búðarsala →
  bud og 0 pör · úttektarsala parast · óþekkt númer parast áfram · endurflokkun losar parið · skýrsla + úttektarreikningur
  → klarad); eftir keyrslu 0 röng pör og 0 óstimpluð skjöl með sölu; á lifandi prófíl Pitstop stendur 2026-úttektin
  „+ reikningur" og R-000931 aðeins undir 🏪 Búð. **Vörðurinn hertur:** T1 notar tegund sölunnar þegar skjalið er
  óstimplað, T2 telur óstimpluð reikningsskjöl sem eiga sölu (grunnlína 0). `audit-all` 48/52 — rauðu eru gögn:
  `solu-id`, `t-s-i`, `kredit-tenging` (3 > 2), `osendar-krofur`. netvörður ekki kallaður: engin vörðuð skrá snert;
  gátlistanum fylgt (vistun stöðvast aldrei, nýtt invariant fékk vörð). **Ekki gert:** `bud` er ekki öruggt merki um
  „ekki úttekt" í peningasýnum. Hamraborg ehf (R-000577) og JDÓ ehf. (R-000531) eru úttektir þar sem tækin komu í
  búðina og voru rukkaðar með yfirferðar- og hleðslulínum, svo „Gleymst að rukka?" síar búð ekki út.
- **2026‑09‑15** — **XML-höfnunarmál lenda undir „Þarf svar frá þér" með samantekt — og vörðurinn keyrir föllin í stað þess að lesa aðeins textann (`payday-push.cjs` vörðuð leið).**
  XML-höfnun þarf alltaf svar eða handtak frá Agnari (netfang, XML handvirkt úr Payday eða ákvörðun um að loka), en
  `skraXmlHofnun` stofnaði málin án `spurning` og með `nidurstada` sem samantekt. #1057 (R-000929 Berjarimi 14, 14.09.
  21:45) lenti því undir „Tilbúið — bara samþykkja" í 368aa; Claude merkti #1048–#1050 og #1057 í höndunum. Nú ber
  málið `spurning` og samantektin (um `fela_kt`) segir hvað vantar: *pósturinn fór* → „Þarf frá þér: Payday tók ekki
  við XML — pósturinn fór; sendu XML handvirkt ef viðskiptavinurinn þarf rafrænt, annars lokaðu."; *ekkert netfang* →
  „Þarf frá þér: Vantar netfang á <nafn> — XML er hafnað, svo reikningurinn fór aðeins sem krafa í banka."; *drög* og
  *enginn reikningur (502)* fá eigin texta svo samantektin segi aldrei „krafa í banka" þegar ekkert fór. Kallið á eftir
  `markSaleInvoiced` sendir `postur: !!payload.sendEmail` og `drog: mode === 'draft'` (sama skilyrði og `nidurstada`).
  200/502-svör, röðin, tvítekningarvörnin, þakið og 166 óbreytt. Engin gagnaskrif — öll 12 opnu XML-málin bera þegar
  `spurning`. **Vörðurinn hertur í tveimur umferðum:** (1) krefst `spurning` og samantektar sem passar við greinina, og
  lokar götunum fimm frá 14.09. með því að keyra `skraXmlHofnun` á gervineti (leitin skilar `til[0].id`, merkið ber
  sölu-id í leit og á málinu, hvert kall — app_problems, leit, stofnun — fellur á þakinu, `app_problems` er raunverulega
  kallað) og `synaXmlHofnun` + `esc` úr 166 í gervi-DOM með `<x-…>` í hverjum reit; (2) netvörður sýndi að 17 af 19
  stökkbreytingum hans sluppu samt, m.a. **tvítekið fall** (vörðurinn prófaði fyrstu skilgreininguna en í JavaScript
  keyrir sú síðasta), þak 1 ms, raðkeyrsla á eftir hangandi kalli og `postur: !!payload.sendEmail && …`. Herðing hans
  tekin inn (ein skilgreining á hverju falli, þak 1–3 s, gervinetið hafnar kalli með þegar-aborted `signal`,
  `created: null` í 502-kallinu, óskilyrt `markSaleInvoiced`, málið sýnilegt á borði Agnars, titill, severity og
  fingerprint, `deleted_at`-sía), auk `severity: error` við óvænta XML-villu. Ekkert net og enginn `fetch(`-texti, svo
  vörðurinn helst í `--static`/pre-push. **Sannreynt:** harness 16 atburðarásir, 87/87 (stubbað, engin Payday-sending);
  44 stökkbreytingar RAUÐAR (26 þeirra GRÆNAR á gamla verðinum) og 19 stökkbreytingar netvarðar RAUÐAR; grunnlína
  GRÆN. `audit-all` 47/52 fyrir og eftir — sömu fimm gagna-rauðu: `solu-id`, `t-s-i`, `kredit-tenging` (3 > 2),
  `osendar-krofur` (8 > 3), `para-tegund` (2 pörun frá 01.09-triggernum). netvörður: **SAFE** (keyrður sem
  general-purpose með `.claude/agents/netvordur.md` orðrétt, því agent-tegundin var ekki skráð í lotunni).
  **Utan umfangs, bíður Agnars:** tillögulínan í `notes` segir „dugar pósturinn; lokaðu þá málinu" líka þegar enginn
  póstur fór (samantektin segir rétt til).
- **2026‑09‑14 (kvöld)** — **XML-höfnun birtist strax á skjánum og stofnar mál á Þjónustuborðinu (`payday-push.cjs` vörðuð leið + `166`).**
  Agnar: „poppa upp villa strax upp á skjáinn og setja á þjónustuborð". `skraXmlHofnun` stofnar nú líka eitt mál per
  sölu í `thjonustubeidni` (á Agnar; merkin `samthykki`, `payday-xml`, `payday-xml-sala:<id>`). Fyrst er leitað eftir
  merkinu, svo endurtekin sending tvítekur ekki málið (#1048–#1054 standa). Sama 3 s þak og `Promise.allSettled`; kt
  hreinsuð með `fela_kt` úr titli, samantekt og lýsingu. Payday-slóðin er ekki hreinsuð — uuid-ið í henni skemmdist í
  færslunni kl. 17:09. Svörin bera `xml_villa` og `bord_mal_id` (aðeins viðbót). `166` sýnir `synaXmlHofnun`, fastan
  `alertdialog` í stað Toast, bæði í stakri sendingu og fjöldasendingu. Harness 14 atburðarásir, 68/68;
  `audit-payday-xml-skraning.cjs` hertur og 15/15 stökkbreytingar netvarðar RAUÐAR. `audit-all` 49/52 — rauðu eru gögn:
  `audit-solu-id` og `audit-t-s-i` (gömul) og `audit-kredit-tenging` (prófkreditnóta R-000951, −52 kr, bíður Agnars).
  netvörður: **SAFE**. Fimm göt í verðinum sem aðeins harnessið nær (leitarsvar, merki án sölu-id, `signal` á
  málsstofnun, `skraVillu` aldrei kallað, `esc`) — herða næst.
- **2026‑09‑14** — **Payday-höfnun á rafrænum reikningi (XML) er ekki lengur þögul (`payday-push.cjs`, vörðuð leið).**
  Varaleiðin (`/electronic invoice/i`) bjó reikninginn til aftur án XML og sendi í pósti, eins og á að vera, en
  Payday-villan fór aðeins í svar vafrans og gleymdist. Mælt í Payday 14.09. (Saga-flipar, aðeins lesið): af 36
  ógreiddum reikningum fengu 15 ekkert XML, samtals 1.504.935 kr; Plaza R-000852 og tveir aðrir tóku við XML þegar
  það var sent handvirkt síðar, svo fyrsta höfnunin var tímabundin. Nú kallar varaleiðin `skraXmlHofnun` →
  `app_problems` kind `payday_xml_hafnad` (`warn` við „does not accept", annars `error`): í 502-greininni ef
  endurtilraun án XML mistekst, og **á eftir** `markSaleInvoiced` ef hún tekst, svo skráningin standi aldrei á milli
  Payday-reiknings og merkingar sölunnar. Hún gleypir villur, hefur 3 s `AbortController`-þak og hreinsar kt með
  mynstri gmail-send; 200/502-svör kallenda óbreytt. Stubbað harness: 10 atburðarásir, 47/47. Nýr vörður
  `tools/audit-payday-xml-skraning.cjs`: RAUÐUR á a0b632d (4 brot), GRÆNN nú; hertur eftir ábendingu netvarðar svo
  stökkbreytingarnar M5 (þak fjarlægt) og M6 (`fela_kt` ekki beitt) eru RAUÐAR. `audit-all` 49/52 — sömu 3 gömlu
  rauðu. netvörður: **SAFE**. **Tvennt að vita:** engin síða les `app_problems` enn — merkið berst aðeins í sópuninni;
  og GitHub seinkaði 06:10-tímakeyrslu `deploy.yml` til 12:37, sem birti wip-hausinn 0a3f978 með óvirku millistigi
  þessarar breytingar (fall án kalla). Sama dag stillti Agnar 74 staði Eignaumsjónar á `payday_delivery='electronic'`;
  8 ógreiddir reikningar án XML fóru á borðið (#1039–#1046).
- **2026‑09‑14** — **`.limit(N>1000)` er sama gildran og fastur `.range` — 20 fyrirspurnir blaðsíðuflettar og vörðurinn grípur þær (`audit-pagination.cjs`).**
  PostgREST sker hvert svar í 1000 raðir, skilar 200 og segir ekkert. Aðalregla varðarins taldi hvert `.limit(`
  afmörkun, svo `.limit(5000)` slapp. Mælt með publishable-lyklinum: fjórar af 20 slíkum fyrirspurnum í `js/`
  töpuðu þegar röðum — `153` `v_skodunar_manudur` 1000/1.250 (allir staðir eftir id 1544), `236` `customers_base`
  1000/1.152 (Sameining sýndi „Grunnskrár til: 1,000" og bauð „🆕 Ný base" þar sem grunnur var til), `27`
  `fyrirtaeki` ×2 1000/1.250 og 1000/1.180 (nafnalistar Tilboðs og Sérverðs enduðu í „S"). Allar 20 fara nú í
  gegnum `DB.fetchAll` með einkvæmri röðun (`id`; `fyrirtaeki_id` í viewinu), villumeðferð óbreytt. FAST-reglan
  flaggar nú `.limit(N>1000)` — RAUTT, engin grunnlína, engin ALLOW. **Hreinsirinn var sjálfur gat:** regex-
  hreinsirinn tók `/*` í `accept="image/*"` (09:265) sem athugasemd og faldi línur 265–459, þ.á m. `.limit(2000)`
  á 399; úttak hans þýddist ekki í 20 af 369 skrám. Nýi hreinsirinn les strengi, sniðmát og regex (úttak þýðist
  í 369/369). **Sannreynt í báðar áttir:** 61a3a81 → 20 brot (09 með), plantað → 3 (líka á eftir `image/*`-streng),
  athugasemdir og `.limit(≤1000)` → grænt, vinnutréð → grænt. `153` (vörðuð leið): netvörður **SAFE** —
  `skManById` fyllir aðeins eyðu (153:612); hermt yfir 629 staði breytist enginn birtur mánuður í dag og
  tilbúið-staða er ósnert. `audit-all` 48/51, sömu 3 gömlu rauðu (osendar-krofur, solu-id, t-s-i). Sami
  regex-hreinsir var í þremur öðrum vörðum — lagað í færslunni hér á eftir.
- **2026‑09‑14 (seinni lota)** — **Tæki á gjalddaga töpuðu röðum; `solur` í BIG áður en hún nær þakinu; vörðurinn sér nú fyrirspurnir í `Promise.all` og föstum `.in`-listum.**
  `48-notifications` sótti tæki með `next_insp` ≤ í dag+30 ópöguð: 2.118 raðir, bjallan sá 1.000 („1055 alls" í
  framleiðslu, „2173 alls" eftir). `solur` er 832 raðir (+5,5/dag, 1000 um miðjan október). Hert regla fann 32
  staði: 28 ópöguð `solur`-svör (00-legacy ×2, `tekjur.js`, 166 ×4, 197, 199 ×2, 20, 23 ×2, 368 ×5, 369 ×5, 48, 51,
  61 ×2, 92) og 2 á `uttaeki` (48:86, 01:2123) fara í `DB.fetchAll` með `.order('id')` og sama `{ data, error }`-formi;
  11 og 143 fá `audit-pagination:ok` (afmarkað í öðru skrefi). **Tvö göt í verðinum sjálfum lokuð:** (1) segmentið
  náði yfir allt `Promise.all`-fylkið, svo `.range`/`.in` í SEINNI fyrirspurn lét þá fyrri líta út fyrir að vera
  afmörkuð — nú endar það við næsta `.from(`; (2) `.in(` taldist afmörkun hvað sem var í listanum, en
  `.in('greitt_med', ['kort', 'reidufe'])` afmarkar ekkert — nú aðeins `.in(dálkur, breyta)`. Hreinsirinn er
  sameiginlegur (`tools/_athugasemdir.cjs`) í audit-pagination, -thema-frosid (+ CSS), -verk-stada og -status-gildi;
  gamli hreinsirinn braut úttak 26 af 474 JS-skrám og tæmdi raunverulegt CSS í öllum 6 CSS-skrám. Úrelt
  netfang-ALLOW („620 raðir", mælt 652) fjarlægt, 240 blaðsíðuflett; `audit-rodafjoldi` tekur `solur` af VAKTA.
  **Sannreynt í báðar áttir:** hert regla á 6c288bd → 32 brot; plantað → 2 (Promise.all + fastur `.in`-listi) og
  `.in('id', ids)` grænt; lotan → grænt. Tekjur, Bókhald·yfirferð, Aldursgreining, Stjórnstöð, Kröfu yfirlit,
  Þjónustuborð-Kröfur og prófíll 179 sýndu sömu tölur og framleiðslan (borið saman hlið við hlið). `153` (vörðuð
  leið): villa í `v_skodunar_manudur`-sókninni skráð (`skodunar_manudur_failed`) í stað þagnar. `audit-all` 49/52,
  sömu 3 gömlu rauðu. **Utan kóðans:** gáttin (`gatt.js` → `v_next_inspection`) les handvirkan skoðunarmánuð úr
  `app_kv` en appið vistar hann í `app_settings` — 63 staðir sýna viðskiptavinum rangan eða engan mánuð; lagfæring
  í `sql/2026-09-14_v_next_inspection_app_settings.sql`, ÓBEITT.
  **Netvörður: SAFE** — villuhegðun eins í 53 hermdum tilvikum, raungögn eins nema 48 (1.000 → 2.118). Lagfært eftir
  ábendingum hans: `368` `saekjaKrofur` las ekki `rc.error`, svo brást kredit-sóknin birtust bakfærðar kröfur sem
  útistandandi (69 í stað 58) — nú fail-LOUD eins og `369`; `tekjur.js` skráir sóknarvillu (`solur_load_failed`) í
  stað þess að gleypa hana og `00-legacy`-tekjuspjaldið lætur hana falla í sinn `catch`; `tools/audit-solu-id.cjs:130`
  las allar sölur með `customer_id` (824) í einu kalli — blaðsíðuflett. Röðun eftir `id` ræður nú hvaða sala vinnur
  þegar tvær bera sama reikningsnúmer: R-000528 er á sölum 573 og 575 (sama kt) — tvínúmer, á heima í hreinsun.
- **2026‑09‑14** — **Canonical skoðunarmánuður tæmist ekki lengur í ræsingu (`312 CanonStadur` + `89`).**
  `app_problems` hafði 987 `canon_stadur_empty` („v_stadur_yfirlit skilaði 0 röðum", 24.08–14.09) á meðan
  viewið hafði 1179 raðir. Rót: `CanonStadur.ready()` var kallað áður en `DB.init` (modal.js, DOMContentLoaded)
  bjó til `DB.sb`, og `_load()` skilaði `{}` án fyrirspurnar. edge_logs 14.09.: POST á `app_problems` kom á
  undan fyrsta GET á viewið, eða ≤1,5 s eftir hann (útskolunarbiðröð 309). Hermt á lifandi síðu með biðlarann
  tekinn af í 1,5 s: gamli kóðinn skilaði 0 röðum strax og skráði falska villu; nýi beið, skilaði 1180 röðum
  og skráði ekkert. `_load` bíður nú eftir biðlaranum (`_waitSb`, hám. 20 s) og kastar ef hann kemur ekki;
  villa í síðuflettingu kastar (var `break` → „0 raðir"); tómt svar skrifar ekki yfir fyrra kort; `89` merkir
  mánaðar-listann hlaðinn aðeins þegar kortið hefur raðir. Vír 3 stendur: raunveruleg bilun →
  `canon_stadur_load_failed` (einu sinni — var áður tvískráð með `_empty`), 0 raðir frá lifandi biðlara →
  `canon_stadur_empty`. Nýr kóða-vörður `tools/audit-canon-raesing.cjs` (með í `--static`/pre-push). `audit-all`
  48/51 — sömu 3 gömlu rauðu (osendar-krofur, solu-id, t-s-i), engin ný. netvörður: **SAFE** — engin vörðuð
  leið snert, báðir vírar standa, `ready()` hafnar aldrei og enginn kallandi hangir; vörðurinn hertur eftir
  tveimur ábendingum hans (gleyptur `catch` í `_load` og óvarið `__misCanonLoaded` í 89 verða RED).
- **2026‑09‑12** — **Payday-krafan ber ekki lengur innri bókhaldsmerki (`payday-push.cjs`, Verkefnalisti c091f2ff).**
  `buildPayload` setti `solur.athugasemdir` óhreinsaða í `description`. Sótt-slóðin (121) skrifar
  „Kt: … [Sótt …] Afsláttur úr sölu: … Greiðsla: reikningur" aftast í nótuna, og það prentaðist á
  reikning kúnnans í Payday (dæmi #249 Colas 04.09.). Lifandi dry-run 12.09. sýndi það á R-000781 og
  R-000328. `_notes = hreinsaNotu(sale.athugasemdir)`: klippt við fyrsta merki eins og 121
  `extractSaleNote`, og „Payday #N PAID", „(leiðrétt …)" og „Sótt ✓" fjarlægð eins og PDF-reikningurinn
  (10) gerir. Nóta slegin í KÖRFU („Beiðni nr: …") stendur á undan merkjunum og heldur sér (5 af 5).
  Engin gátt snert (void 409, base_id 422, tvítök 409, per-line afsláttur, credit-strip, accountingCost).
  Nýr vörður `tools/audit-payday-lysing.cjs` (GRUNNLÍNA 0): tekur fallið úr skránni milli merkjanna
  `hreinsaNotu:byrjun/endir` og keyrir á 8 raundæmum; `--gogn` á allar sölunótur: 670 frá 01.06., 233
  með merkjum, 0 eftir hreinsun. Netvörður: ✅ SAFE — gamli og nýi `buildPayload` bornir saman á 817 raunsölum: aðeins `description` breyttist (317), ekkert annað í payload; `hreinsaNotu` kastar ekki á neinu JSON-gildi og keyrir á undan öllum skrifum; `audit-all` 45/48 grænt, sömu 3 gömlu rauðu (osendar-krofur, solu-id R-000922, t-s-i). Vörðurinn hertur með tveimur raundæmum sem netvörður sýndi að sluppu ([Sótt]-klipping og dagsett innri lína).
- **2026‑09‑11** — **Sótt tekur tækið af afgreiðsluborðinu (`121`, Verkefnalisti e8caa730).**
  Afhending í Sölu („Sótt ✓") uppfærði `uttaeki.status`/`last_insp`/`next_insp` en hvorki
  `custody_status` né `picked_up_at`, svo tæki stóðu áfram á afgreiðsluborðinu (179 og 210
  skrifa báða reiti síðan 10.09). Nú fá tæki sem viðskiptavinurinn tók og standa á borðinu
  (`móttekið`/`á verkstæði`/`tilbúið`) `custody_status='afhent'` og `picked_up_at`; önnur tæki
  eru ósnert. Villa → `logProblem('sott-afhent', …)` (uttaeki-id, engin kt) en stöðvar ekki
  afhendinguna.
  netvörður: **SAFE.** kt-vistunarleiðir 121 ósnertar; engin ný vörn á vistun; nýja
  invariantið varið með `tools/audit-sott-afhent.cjs` (GRUNNLÍNA 0). **Sannreynt í báðar
  áttir:** sama mæling á `broken`-verkliðum í sóttri verkbeiðni → RAUTT (3 tæki, verkbeiðni 424);
  raunmæling → GRÆNT 0/0. `?v=` hækkað á `121`.
  `audit-all`: 44/47 — þrjú rauð eru eldri gagnastaða, óháð 121: `audit-osendar-krofur`
  (5 ósendar kröfur eldri en 30 daga, 235.467 kr), `audit-solu-id` (R-000922, mál #875) og
  `audit-t-s-i` (Berjarimi 16, mál #879).
  Rót borðsins sjálfs: 164 af 167 tækjum eru í tveimur OPNUM vertíðum (Hagvagnar 156,
  Ferðafélag Íslands 8) og 3 eru prófunartæki — lokunin bíður máls #914.

- **2026‑09‑10** — **POS kanónísk kúnnastofnun sameinuð + vír 3 tengdur.**
  Greinarnar `claude/pos-canonical-customer-id` (`js/pos.js`) og
  `claude/pos-canonical-followup` (`114` + `audit-stadur-nr`) sameinaðar SAMAN, A→B.
  Þær eru óháðar í git en B endurskrifar `audit-stadur-nr` á akkeri sem aðeins er til
  eftir A — sín í hvoru lagi verður vörðurinn rauður.
  netvörður: **CUTS‑A‑WIRE → tengt → SAFE.** Liður 3 slitnaði í A: nýju skrifin í
  `customers_base` og `fyrirtaeki` voru í `try{…}catch{console.warn}` og `.error` aldrei
  lesið, svo sala gat vistast án tengingar (draugafærsla). Tengt: `_logP` →
  `pos_kunni_base_failed` / `_fyrirtaeki_failed` / `_tenging_failed` / `_otengd` / `_villa`.
  Detail ber sölu-id, **aldrei kennitölu** (regla 6) — kt-mynstur hreinsað úr villuboðum
  Supabase, sem geta innihaldið gildið sjálft.
  Varnir halda: 999999 stofnar engan kúnna; rekstrarfélag fær aðeins `customer_base_id`,
  aldrei giskaðan `customer_id`.
  `audit-stadur-nr` hert: sneiðin var föst 3700 stafir og vírinn ýtti
  `if(custId!=null)_u.customer_id` út fyrir hana (falskt rautt). Nú afmörkuð af
  blokkinni (athugasemd → `catch`). **Sannreynt í báðar áttir:** plantað
  `_u.customer_id=custId;` án skilyrðis → RAUTT; raunskrá → GRÆNT.
  `?v=` hækkað á `pos.js` og `114` (greinarnar gerðu það ekki).
  `audit-all`: 43/43. (Eitt tilfallandi rautt á `audit-canon-stadur` — les aðeins lifandi
  gögn, snertir hvorki pos.js né 114; stóðst eitt og sér og á master, grænt í endurkeyrslu.)

- **2026‑09‑09** — **Blátt póstmerki og víð póst↔kúnna tenging.**
  Engin ný vörðuð leið, en tvennt sem varð til við þessa vinnu og á heima hér.
  **(1) Falskt rautt í póstmerkinu.** „Ósvarað" er reiknað sem „ekkert frá okkur
  eftir síðasta innkomna" — en SENT-mappan í `email_digest` byrjar 18.07.2025 á
  meðan INBOX nær til 2015. Allur eldri póstur leit því út fyrir að vera
  ósvarað: **120 af 154 rauðum punktum**. `v_kunni_postur_stada` gildir nú rautt
  og blátt AÐEINS innan þeirrar þekju (`v_sent_thekja` les mörkin úr gögnunum,
  ekki harðkóðuð), eldra verður grænt. Sama regla og rauða umslagið hefur alltaf
  fylgt: **röng viðvörun er verri en engin.**
  **(2) Þjónustulén-gildran** (afbrigði af `a6e54eb`, Greenkey/Kirkjuvellir).
  Netfang endurskoðanda sem er skráð sem netfang kúnna stenst einkvæmnispróf ef
  enginn annar kúnni ber sama lén — og þá eignast SÁ kúnni hvern póst frá hverjum
  starfsmanni þess fyrirtækis. Mælt: `bdo.is` var netfang Hjálpræðishersins
  (bókarinn þeirra situr hjá BDO) og tveir BDO-starfsmenn hefðu verið lagðir til
  sem tengiliðir hans. Vörnin er `v_thjonustulen` — **handvalinn** listi, og á að
  vera það: `hertz.is` á sannarlega við Bílaleigu Flugleiða þótt nöfnin eigi
  ekkert sameiginlegt, svo sjálfvirk nafna-líking myndi klippa réttar tengingar.
  Nákvæmt netfang virkar áfram; aðeins LÉN-tengingin fellur út.
  **(3) `charlize_contacts` hefur enga „tillögu"-stöðu.** `company-mail` les með
  `kennitala not null AND status <> rejected`, svo kennitala á *pending*-færslu
  telst full tenging strax. Aldrei skrifa ágiskun þangað „til samþykktar".
  153 var snert (röðun + þrír textar) — `netvordur` staðfesti línur 1–1353
  bæti-fyrir-bæti óbreyttar og 29/29 grænt fyrir og eftir.

- **2026‑09‑01** — **Viðhengja-vörnin hert + registry-vírinn tengdur.**
  ⚠️ Fyrri útgáfa þessarar færslu sagði að vörnin hefði „aldrei verið til" og að
  `audit-attachment-forms` próf 4 hefði verið RAUTT. **Hvort tveggja var rangt**
  og er leiðrétt hér: vörnin kom með `68c7a66` (2026‑08‑27) og er í `main`.
  Villan var lotunnar: vinnutréð stóð á grein **32 commit á eftir** `main`, þar
  sem vörnin var ekki komin — `grep` fann 0 tilvik og auditið var rautt Á ÞEIRRI
  GREIN. Nákvæmlega regla 2 í CLAUDE.md („`git status` lýgur þangað til þú keyrir
  `git fetch`"). Audit-rauðleiki er ekki staðreynd um `main` fyrr en tréð er
  ferskt; það á að vera fyrsta prófunin, ekki sú síðasta.
  Það sem raunverulega breyttist í dag, ofan á vörnina frá 08‑27:
  **(1)** bilunin er ekki lengur ÞÖGUL — `logAttachmentFailure()` skrifar í
  `app_problems` (`source_app='brunaholf'`, `kind='attachments_failed'`);
  brunahólf hafði aldrei skrifað í registry-ið (0 raðir), svo 3×/dag sópunin sá
  aldrei stöðvaða sendingu. **(2)** `warnings` getur ekki lengur verið tómt
  þegar vörnin skýtur (færsla án `content/driveId/url` skilar nú ástæðu —
  `content:''` féll áður þegjandi í gegn). **(3)** `allowPartial === true` stíft,
  svo truthy-strengur slökkvi ekki óvart á vörninni. **(4)** `requested` talið
  inni í lykkjunni í stað tveggja talningarleiða sem gátu rekið í sundur.
  Persónuvernd (regla 6): `scrubDetail()` hreinsar kennitölur OG slóðir úr
  `detail`. Fyrsta atlagan notaði `\b…\b` og lak `Reikningur_120380-4569.pdf`
  (undirstrik er orðstafur) — mælt á 3.755 skráanöfnum í `customer_documents`
  bera **1.533 (41%) kennitölu**, svo þetta er meginreglan, ekki jaðartilvik.
  Lookbehind/lookahead á tölustaf leysti það. `catch (e)` gat auk þess borið
  fulla slóð með `?token=` inn í registry-ið; slóðir eru nú strípaðar.
  Gamli 08‑27 vörðurinn var orðinn óaðgengilegur kóði undir þeim nýja og var
  fjarlægður — tvær varnir með sama nafni fela hvor aðra fyrir auditinu.
  Prófað: `tools/test-gmail-attachment-guard.cjs` (hegðunarprófun gegn raunveru-
  legum `handler`, stubbað `fetch`) — 422 kemur, EKKERT sent, `allowPartial:true`
  hleypir í gegn, truthy-strengur ekki, N=0 og null-færsla valda ekki fölsku 422,
  kennitala ratar ekki í registry. `audit-all`: 23/23.
  netvordur: CUTS‑A‑WIRE → CUTS‑A‑WIRE (fann stöðu-villuna og kt-lekann) → tengt.

- **2026‑08‑20** — Net founded. Invoice‑OUT guard (blank/wrong/missing → blocked,
  live in prod, #660). Kennitala `999999` trap fixed at the source (#661).
  Problem registry + `window.logProblem` + 3×/day sweep (#661). Five root causes
  recorded in Charlize (invoice‑blank, kt‑trap, kt‑search, email‑token, red‑when‑ready,
  freeze). This doc + `audit-all.cjs` created.
- **2026‑08‑20** — Readiness (`153`) `inService()` **explicit‑removal veto**: a
  hand `⬇ Úr þjónustu` (removed_from_service_at + subscribed:false + er_i_thjonustu
  cleared) now STICKS. Before, the manual equipment blob and live `uttaeki` rows
  re‑qualified a removed company on every refresh, so it kept reappearing
  (Gullsmári 9 → competitor, would not go away). Veto is overridden by any
  re‑activation (er_i_thjonustu=true / subscribed=true — patch 158/198/280) and
  carves out a still‑live brunakerfi contract (`!bruMap`). netvordur SAFE, verified
  on live data (55/57 removed vetoed, 2 correctly escaped, 0 brunakerfi collisions).
- **2026‑08‑20** — Doc‑open links (`153`/`187`) storage‑first + authed proxy: report &
  attachment chips route through Brunahólf `/api/skjal` (server‑OAuth streams the PDF
  inline) instead of raw `drive.google.com/file/d/` links that 404 on un‑shared files.
  Part of the cross‑app "fix‑it‑once" sweep (26 files, both apps → the one live proxy).
  netvordur SAFE (measured 1231==1231 rows keep a link, 0 lost); audit‑all 3/3. Pure
  open‑URL change — no readiness/OUT/kt/save touched.
- **2026-08-21** — Sala/Sótt fix cluster (netvordur SAFE, audit-all 3/3):
  **Sótt prepaid banner** (`121`, 8d2ba49): the GREITT "greitt fyrirfram" gate had been
  flipped to `!!paid_at` (08-20), lighting green on 187 reikningur sales (bank-sync
  stamps paid_at) so tæki went out óuppgerð; display gate reverted to a denylist
  (paid_at AND greitt_med ∉ {reikningur, greitt síðar}), settlement `prepaid=!!paid_at`
  left intact so no paid sale is disturbed. **POS name corruption**
  (`pos.js`/`00-legacy`, 422449f): real kt + empty name saved "kt: <kt>" as the NAME →
  only the kt reached label/Verkstæði/Afgreiðsla, then it dropped; now falls back to
  'Viðskiptavinur' (kt stays in customer_kt) + 00-legacy blanks a kt-placeholder before
  the vidskiptavinir upsert so it can't clobber a real name; kt-trap invariant unchanged.
  **Editor discount un-bake** (`142`, f56ce35): un-bakes POS "· −N% afsl." lines on load
  so the per-line % shows in drafts/edits and re-entry can't double-apply; print==booking
  verified, bounded ≤~1 kr re-save drift on drafts. **Phone at Sala** (`114`, 5cd173a):
  editable Sími box on the selected-customer card → state.customer.simi. Non-guarded same
  day: label-print phone field (`139`, #17) + rekstrarfélög upload-key sanitise (`111`, #18).
- **2026‑08‑23 — Factcheck Task 1: tæki→starfsstöð FK join** (`153`, `199`, PR #706):
  `153-arsskodun.js` taldi tæki per fyrirtæki með fólduðu client‑nafni
  (`uttaeki.client == fyrirtaeki.nafn`) → tvítaldi fjölstaða‑rekstrarfélög (Bílabúð
  Benna sýndi 13 tæki á báðum Krókhálsi og Fiskislóð). Fært á beina FK‑ið
  `uttaeki.fyrirtaeki_id` (`loadActiveUnitsByFid`/`loadNextInspByFid`, `hasUnits`
  `153:302`); `199` skoðunarmánaðar‑fallback samræmt (base→fyrirtaeki_id). Vörður:
  readiness‑settið óbreytt á lifandi gögnum (in‑service OLD 683 = NEW 683, 0 drop‑outs
  — netvörður hermdi tvisvar), soft‑eydd fyrirtæki síuð burt (`153:162`), null‑FK virk
  tæki (36, entry 13) talin + `logProblem('uttaeki_null_fid')` svo þau sjáist á
  Kerfisheilsu uns Cowork tengir þau. Nýtt audit `audit-fk-join.cjs` (BASELINE 0) sannar
  að enginn lifandi kúnni detti úr þjónustu vegna joinsins; `audit-all` nú 4/4 grænt.
- **2026‑08‑24 — Ein uppspretta skoðunarmánaðar (`312 CanonStadur`).** Skoðunarmánuður
  fyrirtækis birtist á 5 flötum (`175` Rekstrarfélög, `185` Í þjónustu, `companieslist`,
  `89` mánaðar‑röð, `77` gjaldfallið) og hver reiknaði sinn eigin úr nafna‑strengs
  `min(uttaeki.next_insp)` → ólíkar niðurstöður (Center Hótel Arnarhvoll sýndi janúar
  í stað ágúst; rangur mánuður = gleymd skoðun = brunahætta). Nýr sameiginlegur brunnur
  `js/patches/312-canon-stadur.js` (`window.CanonStadur`) les `v_stadur_yfirlit`
  (skýrsla/reikningur, ein röð per `fyrirtaeki_id`) EINU SINNI; `nextDateOf(id)` skilar
  mánuði AÐEINS úr skýrslu/reikningi, annars `null` (aldrei nafna‑strengs‑dagsetning).
  Allir 5 flötir + `199` prófíllinn lesa nú sama stað. Vörður: `logProblem`
  (`canon_stadur_load_failed`/`canon_stadur_empty`) svo þögult tap sjáist á Kerfisheilsu;
  nýtt audit `audit-canon-stadur.cjs` (BASELINE 0) sannar á lifandi gögnum að ekkert
  fyrirtæki með þekktan skýrslu-/reikningsmánuð tapi honum í viewinu (0/658; 589 í
  þjónustu með mánuð, 69 án → birtast sem gloppur í Ársskoðun `153`, ekki þögult horfin).
  `audit-all` nú 5/5 grænt. Varðir vírar (`153/187`, `10/233/254`, `121`, `payday-push`)
  ósnertir.
- **2026‑08‑25 — GET má ekki skrifa Payday.** `payday-sync-paid` og
  `payday-pull-slokk` skrifuðu á óinnskráð GET (paid_at / payday_invoices_slokk
  spegill). GET er nú alltaf dry-run; POST er eina skrifleiðin. Cron
  (`payday-sync-cron`) POSTar báða leggina. `payday-push.cjs` ósnert. Nýtt
  audit `audit-payday-get.cjs` + `audit-brunakerfi-stada.cjs` (`audit-all` 7/7).
  Sama lota: Brunakerfi yfirlit Staða sýnir ✅ Skoðað YYYY AÐEINS þegar
  `customer_documents` á brunakerfi-skýrslu það ár (`272` `r.years`), ekki
  `last_year_inspected` (Ársskoðunar-flagg).
- **2026‑08‑25 — Brunakerfi Staða krefst skýrslu-skrár.** Fyrsta `r.years`
  leiðréttingin taldi tóm `'#'` og HTML-rusl sem skýrslu. `272` `hasReport`
  krefst nú `http…` URL (PDF/Drive), hafnar `'#'` og `.html`. Center Hótel
  Klöpp / Laugavegur / Plaza halda áfram 2025-skýrslu + Ársskoðunar-flaggi
  2026 án þess að Staða ljúgi „Skoðað 2026". `audit-brunakerfi-stada.cjs`
  uppfært. `153/187` ósnert.
- **2026‑08‑25 — Rekstrarfélög: ein eign = einn `fyrirtaeki.id`.** Ein kennitala
  á margar eignir (Heimaleiga, Center Hótel). `175` týndi `id` við live-hleðslu
  og mátaði aftur á nafni/kt — Hotel Grandi, 🧾-leki á öll systkini, Payday
  ótengt stað. Nú: `co_id` pinnaður, engin `hits[0]`-gisk, `document_pairs` og
  R/PD-númer per stað (`solur.customer_id`). Staðirnir eru **aldrei sameinaðir**.
  `payday-push.cjs` ósnert. Audit `audit-rekstrarfelog-sites.cjs`.
- **2026‑08‑25 — Ársskoðun 🧾-punktar per stað.** `187` `reikMap` var lyklað á
  kennitölu svo einn 2026-reikningur á Center Hótel kveikti bláan punkt á öllum
  11 hótelunum (Hlaðvarpinn, Þverholt 14, Arnarhvoll, …). Nú `reikByCo` á
  `fyrirtaeki_id`; base-only reikningar gilda aðeins þegar base á einn stað.
  `isReportKind` telur ekki `brunakerfi` sem úttektarskýrslu. Invoice OUT /
  payday / kt-save ósnert. Audit `audit-rekstrarfelog-sites.cjs` (187 source).
- **2026‑08‑25 — Reikningar per þjónusta, ekki einn pottur.** `doc_type` er
  alltaf `reikningur` fyrir slökkvitæki OG brunakerfi; merkið er
  `vidskiptategund`. Ársskoðun `187`/`153` sleppir `brunakerfi`/`bud` af
  úttektar-🧾 og `klarad`-grænu (Grandi 2026 par 1295 → R-108001). Prófíll
  `199` skiptir í `invUtByY`/`invBrByY` (óþekkt → úttektarkortið aðeins).
  Rekstrarfélög `175` kveikir ekki 🧾 þegar par og reikningur stangast á.
  Gátt merkir þjónustu. Pörin sjálf eru **ekki** eydd. Invoice OUT / payday /
  kt-save ósnert. Audit `audit-rekstrarfelog-sites.cjs` (`isUttektInvoiceTeg`).
- **2026‑08‑25 — POS fastur afsláttur í körfu.** `lookupKt` spurði aðeins
  tölustafa-kt; DB geymir bandstrik (`420187-1499`) → 0 raðir → RSK 0% yfirskrifaði
  15% Colas Gullhellu. Nú: tveggja-forma `.or` (eins og checkout), 114 skrifar
  `discount_pct` strax, `pickBest` heldur völdum stað. `payday-push` / `totals()`
  / 10/233/254 ósnert. Audit `audit-pos-kt-discount.cjs`.
- **2026‑08‑25 — Ársskoðun blár punktur = reikningur *þessa* staðar.** `187`
  `loadReik` lyklaði `customer_documents` reikning á kennitölu, svo einn
  Center Hótel-reikningur málaði bláan punkt á öll 11 hótel (Hlaðvarpinn /
  Þverholt 14 / Þingholt Apartments 2024+ án eigin reiknings). Nú:
  `hasReikYear` per `fyrirtaeki_id` (+ unique-kt orphan). Skoðað/klarad/
  `isDoneYear` ósnert. Audit `audit-arsskodun-inv-dot.cjs`.
- **2026‑08‑25 — Rekstrarfélög: kennitala + nr.** Agnar: nota númerakerfið
  *með* kennitölunni. `stadur_nr` eitt er ekki einkvæmt (Plaza nr. 2 ≠ Máni
  nr. 2). Payday `accountingCost` verður `"450905-1430 nr. 8"` þegar staður
  er treystur; POS hættir að `.limit(1)` festa reikning á fyrsta hótel
  kennitölunnar; 114 sýnir `kt · nr. N`; 175 parar kt+nr. Audit
  `audit-stadur-nr.cjs`.
- **2026‑08‑26 — Ársskoðun 🧾 = slökkvitækjaúttekt, ekki brunakerfi.** `doc_type`
  er alltaf `reikningur` fyrir báðar þjónustur; merkið er `vidskiptategund`.
  `187` `isUttektInvoiceTeg` sleppir `brunakerfi`/`bud` af `reikMap.byCo` (master
  site-keyed maps, not #728 `reikByCo`). `loadPairs`/`153` `klaradCurP` sleppa
  uttekt+klarad pörum sem vísa á brunakerfis-reikning (Grandi R-108001).
  `isReportKind` telur ekki brunakerfi-PDF sem úttektarskýrslu (Arnarhvoll 2026).
  `199` skiptir í `invUtByY`/`invBrByY`. `175` kt·nr helst; `tegByInv` bætist.
  Pörin sjálf eru **ekki** eydd. Invoice OUT / payday / kt-save ósnert.
- **2026‑08‑26 — Plaza false flag: Drive-einn reikningur málar ekki inv-only.**
  Center Hótel Plaza (193) átti `customer_documents` 9868 / R-107802 (Stolpi
  01.02.26, hleðsla) merktan `uttekt` á staðnum — Rekstrarfélög/prófíls-pillur
  rétt án blás, Ársskoðun kveikti LED af `reikMap.byCo`. Nú: 🧾 við skýrslu =
  site-keyed úttekt; inv-only = `v_uttekt_ar` eða `solur.customer_id`.
  `153` `_docYears` tekur ekki lengur allar base-skýrslur inn á hvert systkini
  (Plaza Sími málaðist grænt 2026 af Klöpp/Grandi). Invoice OUT / payday / kt-save ósnert.
- **2026‑09‑01 — `overflow-x:auto` þvingar `overflow-y:auto`: Númer-glugginn opnaðist ekki.**
  Agnar: „the númer postalcode chooser does not open". Hnappurinn var aldrei bilaður
  — hann toggle-aði, `aria-expanded` fór í `true`, örin í ▴ og `#_ars-pnr-panel` VAR
  í DOM. Hann var klipptur í ekkert. `_ensureArsStrimlarCss()` setur `overflow-x:auto`
  á `#_ars-pnr-row` (svo strimillinn skrunist í stað þess að brotna), og **CSS leyfir
  ekki að klippa annan ásinn og hafa hinn `visible`** — `overflow-y` þvingast líka í
  `auto` (mælt í Chromium: auto/auto). Röðin er 28px há og glugginn var
  `position:absolute;top:100%`, þ.e. byrjaði á neðri brún hennar, utan overflow-boxins.
  Reproduceraðist EINS á skjá og síma. Lærdómur: **klipping breytir ekki
  `getBoundingClientRect`, bara málun og hit-test** — glugginn mældist með
  trúverðuga hæð meðan hann var gjörsamlega ónothæfur, svo `elementFromPoint` er
  eina áreiðanlega prófunin. Nú `position:fixed` + `_pnrPlace()` (hnit frá hnappinum,
  flettist upp ef pláss vantar niðri) kallað úr render-hala og úr `scroll`/`resize`
  hlusturum sem eru skráðir EINU SINNI. Varið af `tools/audit-pnr-panel.cjs`.
  ⚠️ Sama gildra á við `._ars-morow` og `._ars-statusrow` — báðar hafa líka
  `overflow-x:auto`. Hengi einhver popup þar seinna þarf sömu meðferð.
  Invoice OUT / payday / kt-save / readiness (153/187) ósnert — `netvordur`: SAFE.
- **2026‑09‑09** — **„🔍 Sést hvergi" + einstefnu‑vörður.**
  Kröfu yfirlitið síar hart á `greitt_med = 'reikningur'` (`166` `load()`). Allt
  annað er ÓSÝNILEGT þar, sama hversu raunveruleg vinnan er — mælt á lifandi
  gögnum í dag: **63 sölur, 614.018 kr** sem enginn fliparnir fjórir gat sýnt
  (12 félög / 199.384 kr · 51 nöfn‑staðgreitt / 414.634 kr). Fimmti flipinn
  birtir nákvæmlega það mengi, í tveimur aðskildum flokkum, með söluauðkenni í
  hverri línu og tveimur aðgerðum (**→ Í kröfu**, **✓ Merkja greitt**) — ein
  sala í einu, alltaf með staðfestingu sem sýnir upphæð og nafn.
  **Bætt VIÐ, ekki umskrifað:** greinin fyrir `'sesthvergi'` er tekin ÁÐUR en
  kröfu‑fyrirspurnin er smíðuð og fer sína eigin leið (`loadHvergi`), svo
  fyrirspurnin, bunkavalið, `payday-push`, Krafa‑send / Greitt / Afturkalla og
  hinar fjórar sýnirnar eru bókstaflega ósnertar. Í nýju sýninni mælast
  `._ky-pick` 0, `._ky-krafa-toggle` 0 og bunkaborðinn tómur.
  **Einstefnan** (Agnar 20.05.2026: `greitt_sidar → reikningur` er EINSTEFNA):
  í ALLRI skránni er nú nákvæmlega EIN skrifleið á `greitt_med` og hún skrifar
  strengbókstafinn `'reikningur'` — ekkert `greitt_med_prev`, enginn afhökunar‑
  takki, engin leið til baka. `drög → final` fylgir sömu reglu og allar hinar
  frágangsleiðirnar (`payday-push` `markSaleInvoiced`, `142` „Klára sölu",
  `121` við Sótt ✓) svo salan detti ekki úr tekjuskýrslum sem sía á `final`.
  **Gildran sem fannst í leiðinni:** kreditfærslurnar 36 bera ALLAR neikvæða
  `samtals` og detta út á `samtals > 0`. Væri `credit_of` safnað úr eigin setti
  (eins og `166` gerir annars staðar, ~805) yrði settið tómt og **þrjár
  bakfærðar mæður** slyppu inn og litu út eins og ósótt vinna — þ.á m.
  Tannlæknastofan Bæjarhrauni sf, 20.524 kr. `credit_of` er því sótt í
  sérfyrirspurn á `is_credit=true`, og útilokunin er fail‑LOUD.
  **„Sótt"‑merkið er LESIÐ, aldrei skrifað** — það er enn frjáls texti í
  `athugasemdir`/`krafa_note` (1 af 63 merkt). Fjarvera þess sannar ekkert og
  sýnin segir það.
  Nýtt audit `tools/audit-einstefna-krofu.cjs` (GRUNNLÍNA 0) sannar allt
  ofangreint: ein skrifleið með réttu gildi, ekkert `greitt_med_prev`, harða
  sían stendur, `'sesthvergi'` tekið fyrir fyrirspurnina, og engin kreditfærsla
  né bakfærð móðir í mengi sýnarinnar. Hegðunarprófað með ígræddri afturkalls‑
  línu → RAUTT, skrá skilað (md5 óbreytt) → GRÆNT. `audit-all` 33/33.
  Prófað í viðmótinu á sölu 632 (R-000586 „test", 1.426 kr): báðar aðgerðir
  keyrðar, staðfestingargluggarnir lesnir, DB staðfest, salan birtist í
  „📋 Kröfur" eftir umbreytinguna, hermd Supabase‑villa sýndi rauða villu +
  `logProblem` og skrifaði EKKERT — og prófgögnunum skilað í fyrra horf
  (`greitt_sidar` / `drog` / `paid_at` null), staðfest bæði í DB og viðmóti.
- **2026‑09‑11** — **Vinnugluggi krafna (369) sendir aldrei neitt + Payday-drög teljast ekki send (368).**
  Nýr forgangslisti í Kröfur-ham Þjónustuborðsins opnar vinnuglugga með þrepum á hvert mál
  (ítreka, senda kröfu, Payday-drög, krafa ekki stofnuð, færa á aðra kt., gleymd úttekt, greitt síðar,
  auð sala, staðfesta greiðslu, annað). Glugginn er LEIÐSÖGN + FRAMVINDA: eina skrifleiðin er nýja
  taflan `krofu_verkferli` (SQL í `sql/2026-09-11_krofu_verkferli.sql`, ekki beitt), „Tilbúið í vinnslu"
  breytir aðeins stöðu, og lokasending er alltaf Agnars. Vörður `tools/audit-krofu-vinnugluggi.cjs`
  (GRUNNLÍNA 0) sannar: engin fetch/XHR/sendBeacon/rpc//api/ í 369, skrif aðeins á krofu_verkferli,
  ekkert `.delete(`, engin vafra-staða — og að 368 `saekjaKrofur` pari á `payday_id` og telji DRAFT
  ekki sent. **Sannreynt í báðar áttir:** óbreytt 368 → RAUTT (3 brot); afrit af 369 með plantaðri
  `fetch('/api/payday-push')`, `.from('solur').update`, `.delete(` og `localStorage` → RAUTT (5 brot);
  raunskrár → GRÆNT. `audit-daudar-siur` fékk undanþágu fyrir `krofu_verkferli` MEÐ ÁSTÆÐU — taka út
  þegar SQL-inu er beitt. Varðir vírar (`10/233/254`, `121`, `payday-push`, `153/187`) ósnertir.
- **05.10.2026 — Slökkvikerfisreikningur (386) inn í reikninga- og kröfuleiðina.** Agnar (Hótel Varmaland): „getum
  ekki útbúið reikninginn, bara skýrsluna … láta þetta virka svipað og ársskoðun … fari svo í kröfuyfirlit með
  skýrslunni og sendir hana með". 386 fékk „Búa til reikning" (forskoðun → staðfesta → `solur` final,
  `source:'slokkvikerfi'`, sama stærðfræði og 165 `totalsFromLinur`) og tekur skoðunina (`reikningur_at`, skilyrt á
  `updated_at`) ÁÐUR en salan verður til; mistekin sala sleppir takinu + `logProblem('slokkvikerfi_reikningur_failed')`;
  strandað tak (>2 mín, engin sala_id) leitar fyrst að sölunni sem gæti hafa orðið til. **Vörðu vírarnir sem snertust:**
  `payday-push` — skýrslugáttin hleypir nú `uttekt` OG `slokkvikerfi` í gegn (aðrar sölur áfram aldrei); slökkvikerfissala
  fær AÐEINS `findSlokkvikerfiPdf` (skoðun.sala_id → doc_id → customer_documents doc_type slokkvikerfi, varaleið sama
  staður+ár; engin fyrirtækjaviðhengi, engin slóð frá vafranum). `187` — `isUttektInvoiceTeg` og skipNums telja
  `slokkvikerfi` EKKI sem slökkvitækjaúttekt (annars falskt grænt ár á Varmalandi), sama í 190. `166 resolveSkyrsla` —
  slökkvikerfissala fær aðeins sína skýrslu (Varmaland á líka slökkvitækjaskýrslu 2026). Invoice OUT (10/233) aðeins
  KALLAÐ. DB: `sql/slokkvikerfi_reikningur.sql` (beitt) — `set_vidskiptategund` merkir source slokkvikerfi →
  vidskiptategund slokkvikerfi (var 'uttekt' úr línunum Skýrslugerð+Akstur); `auto_pair` parar slíkan reikning aldrei
  sjálfkrafa (hefði getað lokað bíðandi úttektarpari sem „klárað"). Vörður `tools/audit-slokkvikerfi-reikningur.cjs` —
  **sannreyndur í báðar áttir:** fjórar plantaðar veikingar (gátt opnuð fyrir pos, viðhengi í 166, 190 án slokkvikerfi,
  takinu ekki sleppt) → RAUTT hver um sig; raunskrár → GRÆNT. Prófað í vafra með ÖLLUM skrifum lokuðum/fölsuðum:
  forskoðun 29.000 + 6.960 = 35.960 kr, röð skrifa tak → sala → tenging, PDF-vistun kölluð með R-númerinu; Kröfu
  yfirlit með gervisölu sýnir „Slökkvikerfisskýrsla 2026 fylgir" og payday-push-beiðnin (stöðvuð) ber slóð skjals
  10103; `findSlokkvikerfiPdf` sótti 44 kB %PDF af Varmalandi og null á stað án slökkvikerfis.
- **2026-12-24 — Skýrsla ársins valin eins alls staðar, og reikningur úr pari á ársspjaldinu.** Ein regla (`517 veljaSkyrslu` = `_reikningur-solu.cjs`):
  par við þennan reikning → nýjasta skoðun (ódagsett skýrsla raðast á skráningardaginn, sé hann sama ár) → hæsta id. Snertir **`payday-push`**
  (`fetchReportDoc`, `kerfisskyrslaArsins`) og `166 resolveSkyrsla`. Á þjóninum víkur skýrsla með gömlu nafni og kennitölu fyrir annarri skýrslu ársins
  sem stemmir; sé hún ein er sendingin stöðvuð áfram. Leiðrétting yfir áramót reynir ár gömlu sölunnar, svo ár þeirrar nýju. `199`: reikningur
  úr pari fyllir aðeins eyðu, ber ekkert ✕ (það eyddi skráningunni á hinum staðnum) og er ekki hakaður í „Senda“. **Vörður:**
  `audit-slokkvikerfi-reikningur` festir síulínu 166 út á enda og bannar óflokkaða listann eftir hana; sannreyndur með sex plöntuðum veikingum,
  allar RAUÐAR. Próf: `skyrsla-tvaer-sama-ar`, `skyrsla-ein-heimild-sala`, `reikningur-ur-pari-spjald`.
- *Add a line here every time you make something bulletproof.*

---

## Still open (traced, not yet wired in)

- **Individual kennitala:** POS search reads `fyrirtaeki`+`vidskiptavinir` but not
  `customers_base`; RSK kt‑lookup is companies‑only (an individual's *name* can't be
  auto‑fetched — Þjóðskrá, no access). Fix: search `customers_base` by kt + a light
  "kt + name for this invoice" path. Touches the customer model → do carefully.
- **Phone on label from a company kt‑lookup:** looking a company up by kt gives no
  place to enter a phone that then prints on the Brother label (`Print.showJob` uses
  `phone`). Small, same area as above.
- **Email token watch:** Google send‑token expires weekly (OAuth app in "Testing").
  Needs a `-background` probe that mints a token and alerts over an independent channel.
- **Skýrslur freeze:** client‑side render cascade (whole `app_settings` blob cloned
  3–4× per finish + unpaginated 660‑card render). Central plumbing → careful.

## Vörður: vafra-staða (06.09.2026)

`tools/audit-vafrastada.cjs` — staða gagna má ekki búa aðeins í vafra (localStorage/sessionStorage/state.ui) og lagaði kóðinn frá 05.–06.09.2026 (Krafa send / hub_state heilt) má ekki koma aftur. Bannmynstur = RAUTT strax; fjöldi vafra-lykla má ekki vaxa yfir grunnlínu (nýr lykill = meðvituð ákvörðun). Keyrir á báðum repóum. Regla: CLAUDE.md „SAMSTILLT MILLI VÉLA". Úttekt: brunaholf/docs/UTTEKT-VAFRASTADA-20260905.txt.

## Vörður: afsláttarhópur fyrir reikning (09.12.2026)

**Varin útkoma:** reikningsdrög verða aldrei til þegjandi án hópafsláttar félagsins, og hnapparnir sem stofna þau taka lásinn
á undan öllum netlestri.

- **Kóði:** `554-afslattarvordur.js` (`AfslattarVordur.meta / vidvorun / festa`) — les aðeins, 4 s þak á lestrinum. Kallað úr
  `273` (Búa til reikning + lokahnappur), `274` (Klára skoðun), `291` (＋ Stofna drög, `onFinal`), `546` og `548`.
- **Regla sem beit 09.12.2026:** `await` á undan `b.disabled = true` á hnappi sem stofnar drög opnar tvísmellsglugga. Fyrsta útgáfa
  varðarins fór þannig í loftið (291 og 274): tvísmellur á kalt minni stofnaði tvenn drög. Lásinn er nú fyrsta skipun hlustarans.
- **Vörður:** `tools/audit-afslattarvordur.cjs` keyrir `test/afslattarvordur.test.cjs` (raunverulegur texti smellihlustaranna gegn
  hermdu neti). `tools/audit-rekstrarfelag-hopur.cjs` mælir í gögnunum að hver eign undir rekstrarfélagi með hóp beri hópinn.
- **Utan varðarins, meðvitað:** vörur, varahlutir og efni, akstur og vinna, búðarsala; skýrsla sem ber þegar stofnaðan, sendan eða
  greiddan reikning fær hvorki borða né fyllitakka.
