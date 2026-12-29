# Agentaskrá

Kanónísk skrá yfir sérfræðinga og skills sem liggja **á diski í git**. Byggð 31.08.2026 af skrám í `slokkvitaeki`, `brunaholf` og `kjarni`. Claude-artifactið „Agentaskráin" var **ekki** synchað: lota opnaði parent-möppu og hlóð **0 af 23** agentum.

**Regla:** ein staðreynd, einn staður. Heimaskráin er í dálkinum Heim. Kjarni á afrit, ekki frumrit. **Engin fjórða kópia** í parent `.claude/agents` (sú mappa er ekki til og á ekki að verða til).

**Bendlar, ekki afrit (02.12.2026):** `node tools/agenta-bendlar.cjs --sync` skrifar BENDIL fyrir hvern agent með heimaskrá í `~/.claude/agents/` á vélinni: sama nafn, lýsing og tól, en fyrirmælin eru „lestu heimaskrána". Þá eru agentarnir kallanlegir úr hvaða möppu sem lota er ræst í, og ekkert efni er afritað. Keyrt sjálfkrafa við upphaf lotu (`.claude/settings.json` í báðum repóum) og eftir hvert `git pull` (`.githooks/post-merge`). Handgerðar skrár í `~/.claude/agents/` eru aldrei snertar nema með `--yfirtaka`. Nýir bendlar virka frá næstu umferð: mælt 02.12.2026 á vél fór lota sem var í gangi úr 15 í 67 agenta um leið og bendlarnir lentu (þeir skrást þó ekki innan sömu umferðar og þeir eru skrifaðir í).

Opnaðu samt **repo-rótina** (`slokkvitaeki` eða `brunaholf`), ekki parent-möppuna: bendlarnir bjarga agentunum, en skills og `SessionStart`-hookurinn hlaðast aðeins í lotu sem er ræst í repó-rótinni.

Kveikjuorðin í stuttu máli: [`docs/TRIGGERS.md`](TRIGGERS.md). Þetta skjal er nafn, heim, slóð, kveikjur og aldrei-gera.

Teljarinn **153/187** (tilbúið-staða) er **óbreyttur**. Hann er ekki hluti af þessari skrá.

---

## Hvað var úr takti

| Uppspretta | Staða á diski | Vandinn |
|---|---|---|
| Claude-artifact „Agentaskráin" | 0/23 hlaðnir | Cwd var parent-mappa. Artifactið er ekki git. |
| `docs/AGENTASKRA.md` | vantaði | Engin git-heimild fyrir áhöfnina. |
| `docs/TRIGGERS.md` | á diski, **ekki** í `master` | Villuleit-skill vísar hingað; taflan var ócommituð. |
| Jarvis-roster (`brunaholf/jarvis.html` áhöfnin) | 16 sæti | Stemmir við agent-skrár sem eiga roster-sæti. Óbreytt. |
| `kjarni/.claude/agents` | 20 afrit | Afrit (dagsett 20.08.2026), **ekki** heim. Vantar `natalie`, `netvordur`, `elon-musk`. |
| `kjarni/.agents/skills` | 5 **raunveruleg** skills | Ekki stubbar. Platform-tól (schema, shadcn, pgTap, cache). |
| Parent `.claude/agents` | ekki til | Rétt. Ekki búa til. |
| Skill `hindra-kludur` / „hindra klúður" | **ekki á diski** | Leitað í öllum þremur repo. Næsta vörn: `villuleit` + `variant-analysis` + `netvordur`. |
| **`.claude/agents/*.md` í repóinu** | kallanleg sem `subagent_type` **aðeins í lotu sem er ræst í repó-rótinni** | **Leiðrétt 02.12.2026** — hér stóð „ekki kallanleg" (mælt 09.10.2026: nýr agent kom ekki fram í agent-listanum, aðeins `rukkari` sem á spegil í `~/.claude/agents/`). Það lýsir lotu sem er ræst í FORELDRAMÖPPU, ekki repóinu sjálfu. Mælt 02.12.2026 með Claude Code 2.1.334 í einangraðri tilraun: ræst í foreldramöppu → agentar repósins, skills þess og `SessionStart`-hookurinn hlaðast EKKI (aðeins `~/.claude/agents`); ræst í repó-rót → allt hleðst og hookurinn keyrir. Sama dag féll `subagent_type: "arnold"` í lotu sem var ræst í notendamöppunni, einu þrepi ofan við repóið: 3 af 37 agentum sáust. **Svari Agent-tólið `Agent type '…' not found` er lotan ræst á röngum stað.** Segðu Agnari það í einni línu og keyrðu agentinn sem `general-purpose` með skrána orðrétt á meðan (sbr. `netvordur`). Lagfæringin á vélinni: `node tools/agenta-bendlar.cjs --sync` (bendlar í `~/.claude/agents/`, sjá efst; mælt 02.12.2026: lota ræst í tómri möppu utan allra repóa skráði alla 57 bendlana sem agent-tegundir). Lotan sem skrifar nýjan agent getur ekki kallað á hann — hann kemur fram í næstu lotu (mælt 09.10.2026, ekki endurmælt). |

**23 einstök agent-nöfn** á diski (13 í brunaholf + 12 í slokkvitaeki; `joker` og `kunnaskra` eru í báðum sem sitthvor heimaskrá).

---

## 24 agentar

`Heim` = kanóníska skráin. `kj` = afrit í `kjarni/.claude/agents` (stale vs heim). Dual-home: `joker` og `kunnaskra` eiga raunverulega skrá í **báðum** rekstrar-repo (hub vs app).

| Nafn | Roster | Heim | Slóð | Kveikjur | Aldrei |
|---|---|---|---|---|---|
| `jarvis` | 🎩 Jarvis | brunaholf | `.claude/agents/jarvis.md` (kj afrit) | `hver er staðan` · `morgunyfirferð` · `Jarvis` · `hype` · `hvernig gengur` (kafli „Svið yfirlit“ — áður agent `hype`) | Fundin upp tala/dagsetning/nafn. Lestu ekki heilar töflur. |
| `bokari` | 💰 Samantha | brunaholf | `.claude/agents/bokari.md` (kj afrit) | `taxti` · `VSK` · `NLSH` · `uppgjör` · `stemmir tala` · `krafa` (með sala) | Baka afslátt í línu **og** geyma í `afslattur`. Stofna eða senda reikning. |
| `rukkari` | 🦆 Jóakim aðalönd | brunaholf (spegill í slokkvitaeki + ~/.claude/agents) | `.claude/agents/rukkari.md` | `rukka` · `rukkunarmál` · `reikningalota` · `klára reikninga` · `hvað er tilbúið að senda` · `nýjustu póstar` · `sækja úr pósti` (kafli „Póstur → punktar“ — áður agent `eldklar-postur`) · `ósent` · `ógreitt` · `útistandandi` | Senda eða skrifa sjálfur í drög, sölur eða Payday. Giska á tölu. Spyrja um það sem stendur í REIKNINGALOTA.md. |
| `sara-organizer` | 🗂️ Sara (pör) | brunaholf | `.claude/agents/sara-organizer.md` (kj afrit) | `para` · `þekja` · `gloppa` · `vantar að rukka` | Giska á pörun. Stofna/breyta reikningi. Senda póst. Sameina rekstrarfélaga-staði. |
| `sara-coworker` | 🗂️ Sara (skýrslur) | slokkvitaeki | `.claude/agents/sara-coworker.md` (kj afrit, styttra) | `skýrsla` · `úttekt` · `fylla skýrslu` | Yfirskrifa texta sem er þegar í reit. Baka afslátt **og** `afslattur`. Segja „vistað" án lesturs til baka. Hengja brunakerfi á úttekt. Sameina staði. Klára reikning (Klára heimsókn / Klára sölu / kredit) — skilar „í vinnslu“ til `sala-reikningar`. |
| `kunnaskra` | ❄️ Charlize | **bæði** | bh `.claude/agents/kunnaskra.md` (hryggurinn) · slokk sama nafn (app-hlið) · kj = bh-afrit | `kennitala` · `kt` · `999999` · `customers_base` · `rekstrarfélag` · `sameina` · `tvítak` · `Tengireglan` · `hits[0]` · `companyForBld` | Sameina staði rekstrarfélags. Giska / núlla `fyrirtaeki_id`. Eyða/skrifa yfir kúnnaröð án Agnars. Rugla `fyrirtaeki_id` við kennitölu. |
| `skjol` | 🎙️ Freeman | brunaholf | `.claude/agents/skjol.md` (kj afrit) | `Drive` · `PDF` · `endurnefna` · `skjal` | Eyða Drive-skrá (`files.delete`). Treysta skráarheiti. Giska á fyrirtæki. |
| `gagnaleidslur` | 🥊 Statham | brunaholf | `.claude/agents/gagnaleidslur.md` (kj afrit, styttra) | `Tímavera` · `Ajour` · `Redder` · `innsog` | Merkja rautt af hráu „cancel". Giska rekstrarfélags-systur. |
| `hradi` | 💥 Willis | brunaholf | `.claude/agents/hradi.md` (kj afrit) | `hraði` · `hægt` · `polling` · `bundle` | Fullyrða um bata án mælingar fyrir og eftir. Hamra á DB á meðan mælt er. |
| `tengingar` | 😤 Samuel L. J. | brunaholf | `.claude/agents/tengingar.md` (kj afrit) | `lykill` · `tengingar` · `gult` · `rautt` | Falskt grænt. Skila lyklum. Setja lykil í kóða eða skjal. |
| `kerfisheilsa` | 🩺 Dr. House | brunaholf | `.claude/agents/kerfisheilsa.md` (kj afrit) | `bilað` · `niðri` · `timeout` · `eitthvað skrítið` | Úrskurða af status-síðu. Afturkalla deploy til að „prófa". |
| `rambo` | 🪖 Rambo | brunaholf | `.claude/agents/rambo.md` (22.10.2026) | `er óhætt að keyra` · `forskoða` · `hvað getur farið úrskeiðis` · `áður en ég ýti` · `Rambo` | Framkvæma aðgerðina sjálfur. Segja GO án þess að telja raðirnar. Samþykkja sendingu út úr húsi. |
| `oryggi` | 💪 Arnold (RLS-rödd) | brunaholf | `.claude/agents/oryggi.md` (kj afrit) | `RLS` · `policy` · `lekt` · `anon` · `bucket` | Enable RLS án policy. Lyklar í frontend/repo. |
| `framendi` | *(ekkert sæti)* | brunaholf | `.claude/agents/framendi.md` (kj afrit) | hub-flipi, hvar eitthvað í `index.html` býr | Lesta `index.html` í heilu lagi. |
| `joker` | 🃏 Joker | **bæði** | slokk `.claude/agents/joker.md` (app; kjarni + verkefnatafla, lærdómur í skill `joker` → `.claude/skills/joker/references/`, 29.12.2026) · bh sama nafn (hub) · kj = afrit frá 04.11.2026 (á eftir) · yfirferð: `utlitsserfraedingur` | `útlit` · `sími` · `mobile` · `þröngt` · `endurhanna` · `mockup` · `chatgpt mockup` | Giska á útlit án skjás. Endurskrifa síðu eftir ChatGPT-mynd. `node deploy.js`. Harður stoppari á Vista. Fara framhjá Stílstjóra. |
| `natalie` | 🌸 Natalie | slokkvitaeki | `.claude/agents/natalie.md` (**ekki** í kjarni) | `stemmir þetta` · `er þetta rétt` · `factcheck` · `farðu yfir árið` · `hvað er satt hérna` | Leiðrétta gögn. Skrifa í `solur` / `uttaeki` / `customer_documents`. „Nokkur tilvik" án töflu. |
| `netvordur` | *(ekkert sæti)* | slokkvitaeki | `.claude/agents/netvordur.md` (**ekki** í kjarni) | `öryggisnet` · `er óhætt` · `brýtur þetta` · `audit-all` | Breyta kóða (úrskurðar SAFE / CUTS-A-WIRE). Persónu-kt í log. |
| `elon-musk` | ⚡ Elon Musk | slokkvitaeki | `.claude/agents/elon-musk.md` + skill sama nafn (**ekki** í kjarni) | `árs` · `ársreitur` · `pera` · `FULLBÚIÐ` · `VANTAR` · `SOURCE` · `FILTER` | Endurstíla `._yr`. Sameina hótel á kt. `hits[0]`. `node deploy.js`. Vista allan Ársskoðun-blob. |
| `prentun` | 🏷️ DeVito | slokkvitaeki | `.claude/agents/prentun.md` (kj afrit) | `prentun` · `QR` · `miði` · `Brother` · `raðnúmer` | Gamla QR-fallback (falskur QR). Geyma QR í dálk. |
| `kort` | 🗺️ Ramsay | slokkvitaeki | `.claude/agents/kort.md` (kj afrit) | `kort` · `pinnar` · `geocode` · `Leaflet` · `kill-dots` | Vektor-merki (á að vera `L.divIcon`). Rugla við `bord-flettur` (síðurnar). |
| `sala-reikningar` | *(ekkert sæti)* | slokkvitaeki | `.claude/agents/sala-reikningar.md` (kj afrit) · tól `tools/reikningur-lokaathugun.cjs` | `reikningur` · `sala` · `POS` · `Payday` · `dkPlus` · `afsláttur` · `krafa` · `kreditfæra` · `endurgera reikning` · `færa á kennitölu` · `rangur greiðandi` · `lokaathugun` | Afsláttur á tvo vegu. Blokka Vista. Yfirskrifa úttektartexta. Leiða vottun af tækjalista. Segja reikning tilbúinn án lokaathugunar (tafla til Agnars). |
| `thema` | *(ekkert sæti)* | slokkvitaeki | `.claude/agents/thema.md` (kj afrit) | `þema` · `skinna` · `Brunastál` · `theme.css` | Endurvekja þemaskipti (frosið 17.08.2026) án Agnars. |
| `samthykktir` | 🕵️ Columbo | slokkvitaeki + **`~/.claude/agents`** | `.claude/agents/samthykktir.md` (spegill í heimamöppu, svo hann er líka kallanlegur úr lotu sem er ræst utan repó-rótarinnar; sbr. leiðréttinguna 02.12.2026 að ofan) | `klára svörin` · `yfirfara svör` · `vinna úr Samþykkja` · `ég er búinn að svara` · `afgreiða samþykktir` · `hvað bíður Claude` · `svörin mín á þjónustuborðinu` | Framkvæma án þess að endurmæla forsenduna (9 af 93 voru röng 08.10.2026). Gera meira en ✓ lofaði. Loka máli án mælingar. Senda póst eða kröfu — lokasending er Agnars. |
| `odin` | 👁️ Óðinn | slokkvitaeki (frumrit) + brunaholf (afrit) | `.claude/agents/odin.md` · reglubók `odin_reglur` · úrskurðir `odin_urskurdir` | `Óðinn` · `Odin` · `kenna Óðni` · `reglubók Óðins` · `samþykkja fyrir mig` · `augljósar samþykktir` · `fara yfir samþykktirnar` · `fara yfir verkefnalistann` · `vörður tilkynnir` | Veita sjálfum sér heimild. Senda póst, kröfu eða reikning án reglu frá Agnari. Loka máli án mælingar. Fylla borð Agnars eða Verkefnalistann. |
| `bord-flettur` | *(ekkert sæti)* | slokkvitaeki | `.claude/agents/bord-flettur.md` (kj afrit, styttra) | `flipi` · `borð` · `nav` · `bílstjóri` · `aksturslisti` · `bakk` | Blanda bakk-lögum (18/276/277). Nota `history.length` fyrir bakk. |
| `adstod` | *(ekkert sæti)* | slokkvitaeki | `.claude/agents/adstod.md` (kj afrit) | `watchlist` · `banner` · `aðstoð` | (Fasi 2 AI-tips er óunninn; ekki lofa honum.) |

---

## Reikningar: hver á verkið (Agnar 17.11.2026)

| Agent | Gerir | Gerir aldrei |
|---|---|---|
| `sala-reikningar` | Býr til, leiðréttir, kreditfærir og færir reikninga eftir „Verkferli reikninga — SKYLDA“ (efst í skránni) og lýkur hverju verki með `node tools/reikningur-lokaathugun.cjs <R-nr>` + töflu til Agnars | Sendir kröfu. Segir „tilbúið“ án lokaathugunar. |
| `sara-coworker` | Skráir úttekt af vinnublaði og skýrslutexta, skilar heimsókninni „💾 Vista / í Vinnslu“ | Klárar reikning (Klára heimsókn / Klára sölu / Búa til úttektarskýrslu / kredit). |
| `rukkari` | Les og leggur til (tilbúið / vantar / hver ákveður); eina skrifið er tillaga í Drög-stöðina | Skrifar í sölu, reikning, kröfu eða Payday. Sendir. |

Enginn þeirra sendir; Agnar sendir kröfur úr Kröfuyfirliti. Óðins-reglur #30–33 og #49 vísa í sama verkferli.

## Skills sem hindra klúður

`hindra-kludur` / „hindra klúður" er **ekki** skill-mappa á diski. Það sem *er* til og gegnir því hlutverki:

| Nafn | Tegund | Heim | Slóð | Kveikjur | Aldrei |
|---|---|---|---|---|---|
| `villuleit` | skill | slokkvitaeki | `.claude/skills/villuleit/SKILL.md` | `villuleit` · `variant` · `variant-alert` · `sama mynstur` · `er þetta víðar` · `afrit` · `systkini` · `fölsk staðreynd` · `röng join` | Nýtt app / nýr flipi / ný tafla. Laga fyrsta hitt. |
| `vinnublad-i-reikning` | skill | slokkvitaeki | `.claude/skills/vinnublad-i-reikning/SKILL.md` | `vinnublöð` · `lesa inn vinnublöð` · `skönnuð vinnublöð` · `útklippa` · `Vinnublöð-sía` · `fullklára reikning` · `blað í reikning` | Stjórnar `sara` (lestur) + `sala-reikningar` (reikningur, lokaathugun). Sendir aldrei. Nýtt 16.12.2026. |
| `variant-analysis` | skill | slokkvitaeki | `.claude/skills/variant-analysis/SKILL.md` | `er þetta víðar` · `laga þetta alls staðar` · eftir að villa finnst | Segja „lagað" án RÓT/LEITAÐ/FUNDIÐ/LAGAÐ/EFTIR/SANNAÐ. |
| `netvordur` | agent | slokkvitaeki | `.claude/agents/netvordur.md` | sjá að ofan | Sjá að ofan. |
| `uttekt-audit` | skill | slokkvitaeki | `.claude/skills/uttekt-audit/SKILL.md` | `audit` · `samræmi` · `stemmir` · `passar magnið` | Skrifa (lesaðeins). |
| `charlize` | skill | slokkvitaeki | `.claude/skills/charlize/SKILL.md` | `muna` · `skrá` · `Charlize` · `hvernig var þetta` | Spyrja Agnar að því sem Charlize veit nú þegar. |
| `arnold` | skill | slokkvitaeki | `.claude/skills/arnold/SKILL.md` | `staðsetning` · `slökkvigildi` · `flóttaleið` · `byggingarreglugerð` | Rugla við agent `oryggi` (RLS). Roster-Arnold er **bæði**: þetta skill + `oryggi`-rödd. |
| `rekstrarfelog-parun` | skill | slokkvitaeki | `.claude/skills/rekstrarfelog-parun/SKILL.md` (tól: `tools/para-rekstrarfelag.cjs`, `tools/renna-rekstrarfelag.cjs`; fall: brunaholf `para-rekstrarfelag.js`) | `para eftir magni` · `rekstrarfélag stemmir` · `tvíræð` · `vegna-línan` · `sækja til hleðslu` | Para sama reikning við tvo staði. Taka fyrstu sögufærsluna af mörgum. Dæma reikning rangan án þess að lesa PDF-ið. Hreyfa manual/manual_unlink pör. |
| `rannsoknarhamur` | skill | global (`~/.claude/skills`) | `~/.claude/skills/rannsoknarhamur/SKILL.md` | `rannsóknarhamur` · `hvað liggur úti` · `órukkað` · `finna verðmæti` · `ósvarað` | Láta rannsóknarlotu skrifa. Tvö svið á eina lotu. Segja „beið" án þess að hafa lesið gögnin. Rukka kröfu án sönnunar. |
| `elon-musk` | skill | slokkvitaeki | `.claude/skills/elon-musk/SKILL.md` | sama og agentinn | Sjá `elon-musk` að ofan. |
| `deploy` | skill | slokk + bh | `.claude/skills/deploy/SKILL.md` | `deploy` · `ýta` · `deploy.js` | `node deploy.js`. |

---

## Bakgrunnsvaktir (luna-bridge)

Bakgrunnsrunnur á vél Agnars (`luna-bridge`, git; `watcher.js` í Task Scheduler á mínútu → `automation_triggers`). **Ekki subagentar** — ekki kallanlegar sem `subagent_type`; kóðinn er í `luna-bridge`, ekki í `.claude/`. Verk fyrir vaktina: settu `assigned_agent='vakt'` á `beidni`-verk á Verkefnalistanum.

| Vakt | Skrá | Hvað | Kveikt | Aldrei |
|---|---|---|---|---|
| `arnold-vaktin` | `luna-bridge/arnold-vaktin.js` | Eldri grind — fyrirmynd verkefnavaktarinnar. | `arnold-vaktin.kveikt` | Sjá prompt vaktarinnar. |
| `verkefna-vaktin` | `luna-bridge/verkefna-vaktin.js` | Tekur eitt verk (`status=beidni` + `assigned_agent='vakt'`, `vefur` slokkvitaeki/brunaholf), vinnur hauslaust í sérklóni (`C:\projects\slokkvitaeki-vakt` / `brunaholf-vakt`), ýtir grein `vakt/<id>` **án `[deploy]`**, verk → `i_yfirferd` + afgreidsla tegund `sameina`. | `verkefna-vaktin.kveikt` (**EKKI til = SLÖKKT**) | Skrifa í master/main. `[deploy]`. Þjónusta / peningar / póstur / eyðing (bannlisti í prompt **og** `--disallowedTools`). Service-lykill inn í lotuna. |
| `verkefna-sameina` | `luna-bridge/verkefna-sameina.js` | Eftir „Sameina og birta" á borðinu: rebase á master/main, próf, `merge --no-ff` með `[deploy]`, push, staðfest með `build.json`, verk `klarad`. Árekstur/fall → ekkert sameinað, verk aftur í `beidni`. | Keyrt af watcher um `automation_triggers` — ekki háð kveikt-skrá. | Force-push á master. Sameina með próf fallin. |

Smíðað + prófað enda-í-enda 16.11.2026 (SLÖKKT við skil). Skjalfest: skill `verkefnalisti`, `luna-bridge/CLAUDE.md`, agent `bord-flettur` (kafli „Tegund `sameina`"), Charlize `topic='verkefnavaktin'` (#2474). `sameina` á afgreidsla-borðinu er eining 30 (`js/patches/511-bord-afgreidsla.js` + `netlify/functions/afgreidsla.cjs`).

---

## Jarvis-roster (brunaholf)

Áhöfnin á `jarvis.html` (spjaldið Sérfræðingar) er **17 sæti**. Hún stemmir við agent-skrárnar sem eiga roster-nafn. **Ekki** uppfært í þessari lotu.

Sæti: Jarvis · Samantha · Sara · Charlize · Freeman · Statham · Willis · Samuel L. J. · Dr. House · Trump · Arnold · DeVito · Ramsay · Elon Musk · Natalie · Joker · Jóakim aðalönd (🦆 rukkari, svið `rukkun`, 05.09.2026) · **Columbo** (🕵️ `samthykktir`, svið `samþykktir`, 09.10.2026 — nafnið valið af því hlutverkið ER að spyrja einnar spurningar í viðbót áður en máli er lokað).

Agentar **án** roster-sætis (notaðir samt): `adstod`, `bord-flettur`, `netvordur`, `sala-reikningar`, `thema`, `framendi`. Þeir eru í þessari skrá, ekki í HUD-listanum.

Aðrar Jarvis-tölur sem `jarvis.md` telur ósamræmdar (ekki lagaðar hér): `js/jarvis-voice.js` AGENTS = 16 raddir; `svid-status.js` SVID = 13 svið. Roster er útlit, ekki loader.

---

## Kjarni: afrit vs raunveruleg skills

`.claude/agents/` í kjarna er **samsteypa afrita** (CLAUDE.md: „Afrit, ekki frumrit", afritað 20.08.2026). Breytingar fara fyrst í Heim-dálkinn hér að ofan.

Afritin eru **ekki stubbar** (fullar skrár) en þau eru **stale**: stærðarmunur vs heim, og þrjú nýrri agentar vantar (`natalie`, `netvordur`, `elon-musk`). Ekki lagað hér; kjarni er ekki git-heimildin.

`.agents/skills/` í kjarna eru **raunveruleg** platform-skills (ekki stubbar, ekki afrit af slokk/bh):

| Skill | Slóð | Notað þegar |
|---|---|---|
| `supabase-schema-migrations` | `kjarni/.agents/skills/supabase-schema-migrations/SKILL.md` | Schema / RLS / migrations. Aldrei handskrifa migration. |
| `shadcn-expert` | `kjarni/.agents/skills/shadcn-expert/SKILL.md` | shadcn/ui í Next.js. |
| `pgtap-test-generator` | `kjarni/.agents/skills/pgtap-test-generator/SKILL.md` | pgTap / RLS-próf. |
| `nextjs-cache-components` | `kjarni/.agents/skills/nextjs-cache-components/SKILL.md` | Next.js 16 `use cache` / PPR. |
| `component-to-shadcn-component-converter` | `kjarni/.agents/skills/component-to-shadcn-component-converter/SKILL.md` | Flytja UI yfir í shadcn. |

Kjarni á líka `.claude/skills/` (viðskipta-afrit + hönnun). Þau eru ekki heim.

---

## Repo-vísun

| Lén | Repo |
|---|---|
| App, POS, Ársskoðun, Bílstjóri, QR, kort | `slokkvitaeki` |
| Hub, customer.html, Drive-tól, Jarvis-síða, RLS | `brunaholf` |
| Ný Next.js / schema / shadcn | `kjarni` |

Bæði slökkvitæki og brunahólf lesa sama Supabase `osfdzskyvisifcwyjkuk`.

**Hvernig Agnar sendir:** opna rétt repo, líma eina línu úr [`TRIGGERS.md`](TRIGGERS.md), t.d. `villuleit: sama mynstur og Plaza`.

## Tengt

- Kveikjur: [`docs/TRIGGERS.md`](TRIGGERS.md)
- Charlize-vísun (eldri listi, 12 slokk-agentar): `.claude/skills/charlize/references/agentar.md`
- Öryggisnet: [`docs/ORYGGISNET.md`](ORYGGISNET.md)
- As-built: [`docs/RAFKERFI.md`](RAFKERFI.md)

**23.10.2026 (mál #1239):** `hype` sameinaður í `jarvis.md` (kafli „Svið `yfirlit`“) og `eldklar-postur` í `rukkari.md` (kafli „Póstur → punktar“). Engin virkni breyttist. Afrit í kjarna (`hype.md`) er ósnert — kjarni er ekki git-heimildin.
