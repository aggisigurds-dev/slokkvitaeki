# Verkhringrás Arnolds — Búnaðargreining gerð af kerfinu sjálfu

*Agnar 21.10.2026: „reyna gera kerfinu kleift að geta gert þetta sjálft, með einhvernskonar verkhringrás" og „turbo takka sem setur bara
allt heildar ferlið í gang".* Þessi skrá er forskriftin: hvaða Claude-lota sem er (tímasett verk **arnold-vaktin**, Agnar sjálfur eða vél á
bridge) getur tekið verk úr biðröð og skilað fullbúinni Búnaðargreiningu — greining vistuð, PDF í Viðhengi, sýnileg í Þjónustugátt.

## Hringrásin

```
Turbo-takki (474 í appinu) ─┐
bgr_verk.cjs bida <cid> ────┴→ bunadargreining_verk (status bida)
                                   │  naest            (bida → i_vinnslu, atómískt)
                                   ▼
 1 UNDIRBÚA   undirbua <id>   blöð úr teikning_bord sótt, vigur/skönnun flokkað, GRIDDED nærmyndir (h*_*.png) + yfirlit
 2 LESA       þú (vision)     skönnun: lestu nærmyndirnar → lestur.json   ·   vigur: `vigur <id>` (textalag) → frambjóðendur
 3 SANNREYNA  yfirlag <id>    sann_h*_*.png — hver hringur á tákni, ekkert tákn án hrings → leiðrétta lestur.json
 4 VISTA      vista <id>      bunadargreining-röð (UTF-8, auðkenni, texti, teikningar); virk röð fyrir fer í sögu (aldrei eytt)
 5 SKÝRSLA    skyrsla <id>    2 PDF (ein síða · hver hæð á sér blaði), 1,3 MB hvor, í Viðhengi félagsins
 6 3D-MYND     (VALKVÆTT — ekki hluti af venjulegum Turbo; aðeins hús sem hafa veggjavinnu í Teikningu. Agnar 21.10: „láta venjulega Turbo vera búnaðargreininguna, fyrst þarf að þjálfa veggjagreininguna betur“) render <id>     blöð skráð á ramma borðsins (FFT) → sena úr appinu (hausalaus Chromium, blenderSena) → tæki GREININGAR inn í senuna → Blender-beiðni (automation_triggers) → mynd á hverja hæð með
                               veggjavinnu → bunadargreining.render (sýnt á spjaldinu). Hæð án veggjavinnu er sleppt. Valkostir: --vh 3.9 (hærri veggir) · --utan r,ut (sía burt gerðir) · --ekki-myndir (tákn í stað ljósmynda)
 7 LOKA       loka <id> "<yfirlit>"   (villa <id> "<ástæða>" ef þú getur ekki klárað — aldrei þegja um það)
```

Allar skipanir: `node .claude/skills/arnold/scripts/bunadargreining/verk/bgr_verk.cjs <skipun>` (úr rót repósins). Framvinda hvers
stigs er skrifuð í `bunadargreining_verk.framvinda` og **sést á Turbo-takkanum** — notaðu `stig <id> <stig> "<texti>"` þegar þú ferð milli
stiga (undirbuningur · lestur · sannreyning · vistun · skyrsla).

Forsendur: Node, Python með `pymupdf` + `Pillow` (`python -m pip install --user pymupdf pillow`), Playwright úr
`C:/Users/Slokkvitaeki/luna-bridge/node_modules` (PDF-gerðin keyrir appið sjálft á lifandi síðu). Vinnumappa:
`%USERPROFILE%\bgr-verk\<id>\`. Lykill: skriftan les þjónustulykilinn `SUPABASE_SERVICE_ROLE_KEY` úr `luna-bridge/.env` við keyrslu (leiðrétt 24.12.2026: hér stóð anon-lykillinn,
en hann les ekki `fyrirtaeki`, `uttaeki` og `customers_base` síðan 23.11.2026, villa 42501). Vanti `.env` segir skriftan það og biðröðin ein virkar.

## Lestur — kjarni aðferðarinnar (hvernig 35 tákn á 4 hæðum urðu rétt)

1. **Rammahnit.** Allt sem þú skrifar er í *rammadílum blaðsins* (6006 á lengri hlið á JPEG Reykjavíkur, 6000 á PDF sem glugginn teiknar sjálfur; `frum` hæðarinnar ræður — sömu hnit og Teikning geymir). Nærmyndirnar hafa
   appelsínugular gridlínur á 200 díla fresti með hnitum í rauðu (`3600`, `1800` …). Hnit tákns = næsta gridlína + færsla innan reits.
   Staðfest: x0/y0 efsta-vinstra horns nærmyndar = `skurdur.x/y` borðsins (eða + k·(breidd−60) fyrir næstu nærmynd) — ef ekki, er eitthvað rangt.
2. **Skýringin ræður.** Lestu fyrst `h*_yfirlit.png` OG heildarmynd blaðsins (`<blað>.jpg` smækkuð með PIL `thumbnail((1800,1800))`) til að finna
   *skýringar og byggingarlýsingu* — þar stendur hvað ÚT / SL / BS / R þýða. Sami stafur getur þýtt ólíkt (Suðurhella: [S] = slökkvitæki,
   Trönuhraun: segulloki). Vanti skýringu: segðu það í `athugasemdir` („R-tákn túlkuð sem reykskynjarar — skýring vantar").
   Vanti skýringu á blaðinu: sjá `references/skammstafanir.md` (NL, BO, EI, GN, HL, ÁV, UV, RS — ekki tæki nema RS; ⚠ NL getur þýtt neyðarlýsing á blaði með skýringu).
3. **Hvað er skráð:** `ut` (ÚT-kassi — útljós/neyðarlýsing, líka þeir sem standa við björgunarop BO), `sl` (handslökkvitæki: SL/SLT/HSL/HST),
   `bs` (brunaslanga/-kefli: BS/BRSL), `r` (reykskynjari), `hiti`, `hb` (handboði), `st` („!“ stjórnstöð/útstöð). **Ekki** skráð: björgunarop (BO)
   sjálf, EI-merki, flóttaleiðaörvar (Agnar: „björgunarop þarf ekki").
4. **Skannanir:** sniðmátsþáttun er hávær — lestu með augunum, nærmynd fyrir nærmynd, og skráðu *miðju* tákns. Tákn á skörun tveggja nærmynda
   skráist **einu sinni**. Teldu í lokin (yfirlagið telur fyrir þig) og berðu saman við yfirlitsmyndina.
5. **Vigur-PDF (textalag):** `vigur <id>` gefur frambjóðendur (`vigur_tokn.json`, `texti_<blað>.txt` með ÖLLUM textanum í lestrarröð —
   byggingarlýsing og skýringar) og `sann_vigur_h*.png`. Þú ræður samt merkingunni af skýringunni. Textalagið er stundum dulkóðað/tómt
   (Skútuvogur 2022) → þá er blaðið skönnun og `crops.py` flokkar það sem slíkt (`tegund`).
5b. **EI-merki og hurðarop í leiðinni (vegghjalp, 21.10.2026 — Agnar: „lesi EI60 í leiðinni og hurðarop, þá auðveldara að fara síðan í veggjagreiningu"):**
   `vigur <id>` les líka (vigur-blöð) **EI-merki** úr textalaginu (EI60, EI30-CS, REI60 … — `ei[]` með rammahnitum og stefnu texta) og **hurðarop** úr
   vigurteikningunni (`hurdir[]`: bogi hurðarblaðsins — strikaður (hver strik í sérteikningu, keðjuð) eða Bézier — hringur felldur að honum, radíus 0,55–1,5 m,
   spönn 55–125°; hjörin = miðja, `breidd_m` = radíus, `blad:true` = hurðarblaðið (strik/rétthyrningur frá hjörunni) fannst). `yfirlag`-myndirnar sýna EI appelsínugult
   og hurðir blágrænt. **Mælt á Fiskislóð 41 við hurðir Agnars: aðeins bogar MEÐ blaði (32 af 32 réttir; 19/27 á 1. hæð — bílahurðir hafa engan boga — og 13/14 á 2. hæð);
   bogar án blaðs voru allir rangir** — `vista` / `vegghjalp <id>` geyma því aðeins þá (`hurdir_an_blads` telur hina). Þetta fer í `bunadargreining.vegghjalp`
   (jsonb, hæð → `{ei[], hurdir[], pxm}`, rammahnit eins og `tki`) og er EKKI búnaður (kemur ekki í samantekt/skýrslu/gátt). Veggjagreiningin má nota það sem festipunkta:
   EI-merki liggur á vegg (stefna = `ori`), hurðarop er gat í vegg (hjör + enda boga). Skönnun: ekkert textalag/vigur → skrifaðu `vegghjalp` í `lestur.json` í höndunum eða slepptu.
6. **Sannreyning er skylda:** `yfirlag <id>` og SKOÐAÐU myndirnar. Hver hringur á að sitja á tákni, ekkert tákn má vera án hrings. Aldrei „vista"
   án þessa — falskar tölur í brunavörnum eru verri en engar.

7. **Ertu á NÝJUSTU blöðunum?** Blöð Teikningar eru ekki alltaf þau nýjustu: Grandi var á 04/2024-blöðum en 12/2024-sett (kjallari + 1. hæð) var gildandi; Þingholt 1. hæð var á 2006-blaði en 2021-blað (veitingastaður) var nýrra. Berðu blöð borðsins saman við `teikn-listi` (nýjasta gildandi aðaluppdráttur á hæð, `urelt:false`) og notaðu nýrra blaðið í greininguna sem **sér blað** (`teikningar`) — Teikningin sjálf er ekki yfirskrifuð; segðu frá því í `athugasemdir`.

## lestur.json (skrifaðu með Write-tólinu — UTF-8; aldrei Python `open(f,'w')` án `encoding='utf-8'`, það skemmdi íslenska stafi 20.10.2026)

```json
{
 "company_id": 1484, "landnr": 101361, "heimilisfang": "Laugavegur 1, 101 Reykjavík (bakhús)",
 "stada": "tillaga", "af": "Claude (Arnold) — verkhringrás: …", "heimild_stutt": "Aðaluppdráttur 1.02 (08.09.2015) …",
 "blad_heiti": { "1. hæð": "aðaluppdráttur 1.02 (2015)" },
 "nytt": false,
 "items": [ {"haed": "1. hæð", "kind": "ut|sl|bs|r|hiti|hb|st", "x": 1065, "y": 804, "stadur": "Gistirými 3 — hurð", "tegund": "(valfrjálst)"} ],
 "texti": [ {"mhl": "04", "titill": "Brunamál — …", "heimild": "Skýringar á aðaluppdrætti …", "kaflar": [ {"fyrirsogn": "Stigar", "texti": "…", "lykill": true} ]} ],
 "heimildir": [ {"titill": "Aðaluppdráttur 1.02 — …", "dags": "2015-09-08", "slod": "<fotoweb .info slóð>", "gildir": true, "athugasemd": "…"} ],
 "athugasemdir": [ "Eitt atriði í setningu eða tveimur — sjá bunadargreining.md, „Orðfar“" ]
}
```

* `haed` = nafn hæðar á Teikningu (`manifest.json`). `nytt:true` (Nýtt-merki á Teikningu) **aðeins** ef engin tæki eru skráð á staðinn
  (`skrad_taeki: 0` í manifest) — annars tvítalning. Sjálfgefið `false`: greining án þess að snerta Teikningu.
* **`texti` og `heimildir` sjást KÚNNANUM í Þjónustugátt** (`gatt/bunadargreining.js`): aðeins staðreyndir úr byggingarlýsingu/skýringum,
  orðrétt eða stytt — engin verð, engin gagnrýni, engin innri skýring. `athugasemdir` eru innri (ósamræmi við tækjaskrá, óstaðfest atriði,
  „skýring vantar") og fara aldrei út. Heimildir með dagsetningu í ISO-sniði (birt sem DD/MM/YYYY).
* `kind` → `bunadur` (fast): sl Handslökkvitæki · bs Brunaslanga / slöngukefli · ut Útgangur (ÚT-merki) · r Reykskynjari · hiti Hitaskynjari ·
  hb Handboði · st Stjórnstöð / útstöð.

## Félag án teikningaborðs

`undirbua` stoppar með „Vantar teikningaborð". Þá: finndu aðaluppdrætti (`teikn-listi?heimilisfang=…` → `landnr` → `teikn-listi?landnr=…`; gildandi blað
= `tegund "Aðaluppdrættir"`, nýjasta dags, `urelt:false` — sjá `../verkferli/finna-teikningar.md`), sæktu blöðin, **veldu hæðir og skurði með augunum**
(skurður nær yfir húsið með málsetningum, ekki nafnreit/afstöðumynd) og skrifaðu `bord.json`:
`{"haedir":[{"nafn":"1. hæð","url":"<innri .info slóð>","frum":{"b":6006,"h":4401},"skurdur":{"x":721,"y":572,"w":2042,"h":1078}}]}` →
`bord <id> bord.json` (neitar að yfirskrifa borð sem er til). Keyrðu svo `undirbua` aftur. Sé blaðið ekki síða 1 í PDF-setti: `"sida":2` á hæðina (klippurnar og vigurlesturinn opna þá þá síðu).

**Hveragerði (kort.is, 30.10.2026):** staðfangaleit þekkir ekki Hveragerði — kallaðu `teikn-listi?landnr=<landnr>&svf=8716` (Hótel Örk, Breiðamörk 1C = landnr 171132); PDF-in koma af skrar.gagnaland.is gegnum `teikn-pdf`. Dagsetning blaða er oftast tóm — veldu nýjasta blað eftir efni (aðaluppdráttur með `haed`), ekki dagsetningu.

## Lokaprófið: appið teiknar sjálft (28.12.2026)

`yfirlag` sannar hnitin, ekki birtinguna. 28.12.2026 voru 20 af 46 greiningum rangar í appinu og í PDF þótt hver úrklippa væri rétt: hæðin átti
ekki `frum` og blaðið var PDF. Lagað í 456 (langhlið / 6000) og í `vista` (tekur `frum` úr manifest). Keyrðu samt alltaf á eftir `skyrsla`:

- `HUB_USER=<kaka> node .claude/skills/arnold/scripts/bunadargreining/almennt/hringaprof.cjs <cid…>` og lestu hverja mynd.
- `node .claude/skills/arnold/scripts/bunadargreining/almennt/takn_ur_greiningu.cjs <cid…>`, svo með `--skrifa`: staðirnir fara í `teikning_takn`.

Margir staðir í einu: `verkferli/margir-stadir-i-einu.md`.

## Reglur sem gilda alltaf

* **Aldrei eyða, aldrei yfirskrifa:** virk greining fyrir fer í sögu (`fjarlaegt_at`); borðið er ósnert nema `bord` (nýtt) eða `nytt:true`.
* **Heiðarleiki:** ólæsilegt blað, vantar skýringu, tala sem þú last ekki → `athugasemdir`, ekki giska. Fáir þú ekki klárað: `villa <id> "<ástæða>"`.
* **Merki Agnars á Teikningu eru hans** (markers) — snertu þau ekki. Þjónustu-/söluupplýsingar (verð, nótur) fara aldrei í greininguna.
* **Staða:** `stada: 'tillaga'` þar til Agnar yfirfer (kúnninn sér þá „staðfest á staðnum við næstu skoðun").
* **Gildrur sem hafa bitið:** Python stdout/skrá er cp1252 á Windows (`sys.stdout.reconfigure`, `encoding='utf-8'`, `PYTHONUTF8=1`); heredoc með
  íslensku í bash brotnar → Write-tólið; PDF 11 MB → `rewrite_images(quality=80)` 1,3 MB; `git`/deploy aðeins þegar kóði breytist (`[deploy]`).

## Arnold-vaktin (tímasett verk)

Tímasett verk sem keyrir á nokkurra mínútna fresti: `bgr_verk.cjs naest` → ef `{}`: hætta strax (ódýrt); annars fylgja hringrásinni hér að ofan
til enda og enda á `loka`/`villa`. Eitt verk í einu. Vaktin hefur sama leyfi og þessi skrá — ekkert annað; hún snertir ekki repóið (ekkert git).
Slökkt: `mcp__scheduled-tasks__update_scheduled_task` `enabled:false`, eða taka verk af biðröð með `afturkalla <id>`.

## Hvar útkoman birtist

1. **Appið** — Búnaðargreining-spjaldið á prófíl félagsins (474): samantekt, hæðir, Prenta (ein síða / hver hæð sér), Turbo-staða.
2. **Viðhengi** félagsins — „<Heimilisfang> - búnaðargreining (ein síða).pdf" og „(hver hæð á sér blaði).pdf".
3. **Þjónustugátt** — eignasíða → „Búnaðargreining" (`gatt/bunadargreining.js`, gögn úr `netlify/functions/_gatt-bgr.cjs`; tól `bunadargreining`
   í gatt-admin, sjálfgefið kveikt): flokkasía, tafla á hæð, hæðarspjöld með merkjum (stækka, sækja), brunavarnatexti úr byggingarlýsingu.
