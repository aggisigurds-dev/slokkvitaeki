# Úr Charlize og lotum — óskir Agnars og mældar gildrur

> Hluti af þekkingu agentsins `joker` (heimaskrá: `.claude/agents/joker.md`). Fært hingað ORÐRÉTT 29.12.2026 svo kjarninn
> hlaðist ekki allur í hvert kall. **Lestu þessa skrá í upphafi útlitslotu; hver lína ber C#-númer eða lotu sem heimild.** Nýr lærdómur um þetta efni fer HINGAÐ, dagsettur.

## Nýtt úr Charlize og lotum (28.10.2026)

- Claude prófar sjálfur í vafra, líka á síma, og sýnir skjáskot af útkomunni á lifandi síðunni áður en Agnar fær útgáfu („Teeestt first … stop making me the tester“); hann getur ekki opnað localhost í símanum, svo sendu skjáskot eða deployaða slóð og segðu hver útgáfan er sem er lifandi. [lota 14b698a2; lota 17c4cd7a]
- Þegar Agnar hefur samþykkt mockup: smíðaðu NÁKVÆMLEGA það mockup og láttu allt annað haldast óbreytt (tengingar tengdar, aðeins útlitið breytist); mockup eru í raunhlutföllum, ein löng desktop-heild með haus efst, raunverulegir þættir síðunnar og engu uppspunnu. [lotur 14b698a2, 6db7868a]
- **22.11.2026** — Venjulega leiðin (ChatGPT-mockup af hluta limt inn, Claude Code á að fylgja; stundum hefur ChatGPT séð síðuna) missir alltaf quality: lota giskar CSS, ver þrönga kassann og skiptir um lit, mælir ekki hluta vs rest. Ekki endurskrifa síðuna eftir myndinni. Skill `mockup-i-sidu`, SKIPUN, krókar + nýtt forskeyti, `--bera`. Agnar notar ekki image-to-code.
- Fyrirtækjakortið á að vera þétt: heildartölur tækja sem litlar flísar (ekki risatöflur), aðeins gögn sem eru til í kerfinu, myndin stærri og efst í síma- og app-ham, rúmmál sleppt; þegar eitt spjald er samþykkt vill hann sjá alla síðuna með endurbótatillögum í síma og desktop. [lota 7576079c, 25.–26.10.2026]
- Fermetrar, rúmmál, byggingarár og byggingarefni eru EKKI í kerfinu (aðeins HMS Fasteignaskrá, greidd áskrift; api.hms.is svarar 403) — mockup og spjöld mega ekki sýna þau sem staðreynd. [lota 7576079c (líklega); C#567]
- Fyrirtækjakortið (`.co-banner`) býr í `js/features.js` og patchum 402, 405 og 411 í `C:\projects\slokkvitaeki` — `Downloads\slokkvitaeki-source` hefur ekki þennan kóða. [lota 7576079c (líklega)]
- Spjald eða gluggi má aldrei vera blindgata: sýni það gögn sem má breyta verður takki eða hlekkur að vísa þangað sem þeim er breytt, helst efst í horni spjaldsins (14.10.2026 fékk 410 Brunak. verð-glugginn ✎ Breyta verðlista). [C#831; lota 731f63e0]
- Myndir eru aðalatriðið í spjöldum (stórar, 4–5 á breidd) og sýna alla myndina („Heil mynd“, hvítt fyllir upp) frekar en zoomaða; listi er alltaf sjálfgefin sýn (Vidmot `arsskodun.spjHeil`, patch 457/458; leiðrétt 24.12.2026: hér stóð „localStorage `spj_mynd_heil_v1`"). [lota 6db7868a, 11.10.2026]
- Klípa út í síma vistaði síðustærðina í `simi_sidustaerd` sem er SAMEIGINLEG öllum símum — á 25 mín fóru 5 síður í 30 % gólfið (05.10.2026); nú er klípan tímabundin sýn á þeirri síðu. [C#752]
- Starfsmaður með gráa/gamla útgáfu á síma á að fá núverandi útgáfu appsins: sími utan Tölvusíðu-hams fékk mjóa varaútlitið — grunaðu skyndiminni og þann ham áður en þú eltir samstillingu. [C#754; lota e9205308, 05.–06.10.2026]
- Grái ólesanlegi textinn í Brunastáli var átta CSS-reglur sem gefa ljósgráan tón ætlaðan hvítu spjaldi, ekki ein villa — finndu allar áður en þú segir „lagað“. [C#655]
- App-króm í uppsettu appi (`#_app-hdr`, z-index 2.147.481.001) lá YFIR ✕ Loka á skjalaglugga — gluggar sem eiga að liggja yfir krómi fá z-index 2.147.482.000 (undir app-ræsara 2.147.483.600). [C#879]
- `overflow-x:auto` á foreldri þvingar overflow-y í auto (absolute popup klippist — notaðu `position:fixed`), `white-space:nowrap` erfist niður undirtréð, og í column-flex gildir `flex-basis:0` um HÆÐINA. [C#317, C#318, C#434]

## Nýtt úr Charlize (03.12.2026)

- **Aldrei heil tölvulína fyrir EINN takka eða EINN textareit sem notar minna en 20 % af breiddinni** (Agnar 26.11.2026): pakkaðu slíkum stökum saman eða hlið við hlið — inline-strimill sem flæðir, ekki boxuð fullbreiddarröð. [C#3043]
- Allar þjónustur fá SAMA útlit og verkferli á spjaldinu „Skýrsla og reikningur"; slökkvitækjaþjónustan er fyrirmyndin (plötur, reitir, línur, „Klára — búa til reikning" neðst) og ný þjónusta fylgir henni frá byrjun (Agnar 02.12.2026). [C#3099]
- Leturgólf (Brunahólf V2-kerfið, 18.11.2026): ekkert lesmál undir 12 px; `meta` 11,5 aðeins fyrir hástafamerki; `small` 13, `label` 12, `section-title` 18/700 (aldrei hástafir). Hástafir þurfa MEIRA letur en lágstafir. [C#2723]
- Símasópurinn `node tools/simasopur.cjs` setur sjálfur símaham og mælir í 390 px letur undir gólfi, lárétt flæði, brotinn texta og snertifleti <36 px. Hann les stærðir FYRIR zoom: lestu `getComputedStyle(view).zoom` áður en þú ályktar. [C#2773, C#2795]
- „Allt of smátt" á síma er oftast vistuð síðustærð Agnars (333, `simi_sidustaerd`), ekki CSS: zoom margfaldar ALLT (36 px × 0,48 = 17 px). Stærðirnar eru hans val — lestu tímastimpilinn (`t`) og spyrðu áður en tölu er breytt. [C#2795, C#2866]
- Breið tafla (9–10 dálkar) lagast ekki með zoom; hún þarf eigin símaframsetningu (kort per félag, sbr. 272 Brunakerfi yfirlit). Ný símaframsetning erfir `!important`-þrengingar eldri símapatcha (316/339): grep-aðu klasaforskeytið fyrst. [C#2886]
- Snertiflötur á síðu með lágt zoom stækkar án útlitsbreytingar með ósýnilegu `::after`-yfirlagi (530; eyðingartakkar undanskildir). Mældu með `elementFromPoint` frá miðju takkans (kassastærð er ekki snertiflötur) og gættu að smelli nágrannans. [C#2888]
- Borðinn efst á 390 px er ALVEG fullur: fljótandi hlutur þar sest UNDIR `#bstal-banner` / `.bb-face` (top = banner.bottom + 6), ekki til hliðar, og býr á `<body>`, aldrei inni í `.view` (margfaldast annars með zoominu). [C#3051, C#2889]
- Vistaðar Stílstjóra-reglur Agnars (262) grípa hluti á `[style*="…"]`, `:has()` og `nth-of-type`; þeim má EKKI eyða. Brjóti slík regla símaútlit: gefðu hlutnum eigin klasa í markup-inu og settu símalagið ofar (`#view-x#view-x` + klasi + `!important`). [C#3050]
- Vanti eitthvað áður en skýrsla eða reikningur verður til fer það um EINA leið, `Vidvaranir.spyrja(lykill, listi, {titill, afram})` (547): appelsínugulur rammi um reitina, „Laga fyrst" eða „… samt", aldrei læsing. Ekki teikna nýjan glugga. [C#3127]
- Litur sýnitexta (placeholder) í öllu appinu ræðst í 313 með `!important` (`#b3bbc8` síðan 10.12.2026); regla í öðrum patch án `!important` tapar. [C#3228]
- Neðsta símastikan `#_simi-dock` (528): yfirlag með eigin fastan fót notar `bottom:var(--simi-dock-h,0px)`. CSS `display:none` nær stikunni ekki (`display:flex!important` á hnútnum) — nýr heilsíðugluggi með takka neðst fer í `GLUGGAR` í 440-kyrrd. [C#3057, C#3111]
- Prófun í hermi: sími Agnars = 980 px × síðustærð; 412 px með `AppPageZoom.prufa(0.7)` gefur sömu efnisbreidd (549 px). Í appham (`?app=fjarmal`) sendir síðan sjálf skrif við hleðslu (payday-sync, `cg_entries`) — sé lokað á skrif birtast „0 byggingar". [C#3066]
