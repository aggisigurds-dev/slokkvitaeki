# Búnaðargreining á mörgum stöðum í einu

Notað 28.12.2026: 46 félög greind og 20 sleppt með skýringu í einni lotu. Eitt hús: `references/verkhringras.md` dugar.
`T` hér að neðan = `node .claude/skills/arnold/scripts/bunadargreining/verk/bgr_verk.cjs`, `ALM` = `.claude/skills/arnold/scripts/bunadargreining/almennt`.

1. **Veldu staði.** Félög með borð í `teikning_bord`, enga virka röð í `bunadargreining` og `teikning_takn` með `slokkvitaeki` eða `slanga` = true.
   Slepptu þeim sem eiga verk með stöðuna `villa`: skýringin þar segir hvers vegna, og hún stendur þar til ný teikning kemur.
2. **Undirbúðu í röð.** `T bida <cid>`, svo `T undirbua <id>` á hvert.
3. **Láttu agenta lesa**, 4 til 6 hús á hvern, mest tveir agentar í einu. Fyrirmælin eru neðst í þessari skrá. Þeir lesa og skila; þeir vista ekkert.
4. **Sannreyndu sjálf(ur) hvern stað** á úrklippu (`T yfirlag <id>`, skoða `sann_*.png`). Skil agentsins eru ekki sönnun.
5. **Er þetta rými félagsins?** Teikning sýnir hæðina alla. Standi tækin öll hjá öðrum leigutaka eða sé blaðið af öðru húsi: `T villa <id> "<ástæða>"`.
   Sé rýmið óvíst: vista og segja það í `athugasemdir`.
6. **Vistaðu:** `T vista <id>`, `T skyrsla <id>`, `T loka <id> "<yfirlit>"`.
7. **Láttu appið sýna það:** `HUB_USER=<kaka> node ALM/hringaprof.cjs <cid…>`. Lestu hverja mynd. **Þetta þrep má ekki sleppa:** 20 af 46 voru rangar
   í appinu þótt úrklippurnar í 4. þrepi væru allar réttar. Reynist mynd röng: laga orsökina og endurgera PDF með
   `HUB_USER=<kaka> node ALM/skipta_pdf.cjs --fra <dagurinn í dag> <cid…>` (snertir aðeins PDF sem við bjuggum til eftir þann dag).
8. **Færðu staðina í táknatöfluna:** `node ALM/takn_ur_greiningu.cjs <cid…>` telur, `--skrifa` skrifar (afrit fyrst). Án þess kviknar bláa ljósið ekki.
9. **Kúnnaminni:** ein setning á félag, það sem kemur á óvart á staðnum (`scope='kunni'`). Ekki tækjatalan. Aldrei í git.

## Fyrirmæli til lestraragenta (afritaðu í beiðnina)

Verkið: finna hvert slökkvitæki og hverja brunaslöngu á aðaluppdráttunum og skrá réttan stað. Rangur staður er verri en enginn.
Lestu fyrst `references/verkhringras.md` („Lestur“ og „lestur.json“), táknatöfluna og „Orðfar“ í `references/bunadargreining.md` og `references/skammstafanir.md`.

### Röð á hverju verki
1. Lestu manifest.json. Sama blað á mörgum hæðum (margar hæðir á einni síðu): hver hæð á AÐEINS tákn af sinni eigin grunnmynd.
2. Finndu skýringarnar á blaðinu: textalag ef það er til, annars skerðu blaðið (PIL/OpenCV) og skoðar textadálkinn stækkaðan. Skrifaðu hjá þér hvaða
   tákn þýðir slökkvitæki og hvað slanga. Sami stafur þýðir ólíkt milli hönnuða.
3. Textalag: hnit tákna fást nákvæm úr vigur_tokn.json, eða beint með pymupdf (page.get_text('words') × frum.b / page.rect.width; gættu að snúningi síðu).
   Orðalistinn þekkir t.d. ekki BSL: leitaðu að því tákni sem skýringin nefnir. Taktu skýringalínurnar sjálfar ekki með.
   Skönnun: skoðaðu nærmyndirnar eina af annarri. Tákn á skörun tveggja nærmynda skráist einu sinni. Hnit = miðja táknsins.
   Vertu viss: skerðu 300–500 díla kringum hvert tákn, stækkaðu 3x og staðfestu að þetta sé táknið.
4. Skráðu `sl` og `bs` ALLTAF. Skráðu `ut`, `hb`, `st` ef táknin eru skýr. Reykskynjara aðeins ef þeir eru fáir (undir 40) eða í textalagi.
5. Skrifaðu %USERPROFILE%/bgr-verk/<id>/lestur.json (UTF-8, Write-tólið). `nytt` er ALLTAF false. `stadur` = rými + kennileiti á mannamáli
   („Lager, við útidyr á suðurgafli“). Fáist rýmisheiti ekki lesið: lýstu staðnum á hæðinni, ekki giska á heiti.
   `af`: "Claude (Arnold): tákn lesin af aðaluppdráttum <dagsetning>".
   `texti`: brunavarnakaflar blaðsins orðrétt, aðeins það sem þú getur lesið með vissu. `heimildir`: blaðið, dagsetning, slóð úr manifest (`inn`).
   Hús með mörgum leigutökum: táknin gilda um hæðina alla, segðu það í athugasemdir („Teikningin sýnir alla hæðina, ekki aðeins rými félagsins“).
6. `cd` í repóið og keyrðu:  PYTHONIOENCODING=utf-8 node .claude/skills/arnold/scripts/bunadargreining/verk/bgr_verk.cjs yfirlag <id>
   SKOÐAÐU sann_*.png: hver hringur á tákni, ekkert tákn án hrings. Lagaðu þar til það stemmir. Lagaðu líka línur sem byrja á „ORÐFAR —“.
7. Engin tákn fyrir slökkvitæki né slöngu á teikningunni sjálfri (aðeins í texta): skrifaðu ekki lestur.json með ágiskun. Skilaðu „ENGIN TÁKN“ og hvað textinn segir.

### Bannað
Ekki keyra `vista`, `skyrsla`, `loka`, `villa`, `bord`, `bida`. Ekki skrifa í gagnagrunn. Ekkert git. Engar breytingar í repóinu. Ekki ræsa aðra agenta.
Þínar hjálparskriftur fara í vinnumöppu verksins. Vélin er með lítið laust minni: ein þung skrifta í einu.

### Skil (stutt, ein málsgrein á verk)
verk <id> · félag · slökkvitæki N, slöngur N, útgangar N eftir hæðum · hvernig táknin líta út og hvaðan skýringin er · hvað er óvíst (nefndu auðkenni/hnit) ·
hvort textinn á blaðinu nefnir annan fjölda en táknin.
