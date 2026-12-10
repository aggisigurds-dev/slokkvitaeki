# Útlitsvélin — Agnar dregur til á striga, Claude breytir kóðanum

Agnar 10.12.2026: „you first analyse the snapshot, frame everything in, and then I can drag boxes around, adjust the
sizes, change fonts color, and then you would make the code changes according to that mockup." Sama dag sneri önnur
lota heilli síðu við út af litlu erindi („wanted to add few numbers in the hero box and he is turning the site
completely around"). Útlitsvélin er svarið við hvoru tveggja.

**Grunnreglan: mockup er aldrei endurbyggt í kóða.** Striginn er aðeins flötur til að draga á. Það sem Agnar breytir
kemur til baka sem LISTI (þessi rammi færðist 24px, þessi litur breyttist), listinn er samningurinn, og á eftir er
mælt að ekkert annað hafi hreyfst.

## Hlutarnir

| Skrá | Hvar keyrt | Hvað |
|---|---|---|
| `tools/utlitsvel/fanga.js` | í vafra, á lifandi síðu | les stök → rammatré: hver kassi, texti og tákn með stöðu, stærð, lit, letri og slóð (CSS-veljara) |
| `tools/utlitsvel/smida.cjs` | Node | rammatré → `<Nafn>.dc.html` (strigaskrá), `uv/<Nafn>.grunnur.json` (grunnlína) og forskoðun |
| `tools/utlitsvel/bera-saman.cjs` | Node | hamur A: strigi borinn við grunnlínu → breytingalisti. Hamur B: ný skyndimynd borin við grunnlínu → hvað hreyfðist |
| `test/utlitsvel.test.cjs` | `node --test` | tilbúin gögn; ver að listinn týni ekki breytingu og finni ekki upp breytingu |

Striginn er Design-strigi Agnars: <https://claude.ai/artifact/31VZHtiP4mizYGUtLNAbQc>, síðan **Útlitsvinnustofa**.
Hver skyndimynd er eitt artboard þar; grunnlínan liggur við hlið þess í `project/uv/`. Hönnunarkerfin Brunahólf V2,
Brunahólf V4 (Dökkt) og Miðakerfið eru uppsett á striganum, svo litir þeirra bjóðast í ritlinum.

## 1. Fanga (lota, innskráð sem uid 10)

Opnaðu síðuna í Playwright í því ástandi sem á að breyta (rétt þema, rétt spjald opið, 1500 px gluggi nema annað sé
beðið um), og:

```js
await page.addScriptTag({ path: '<repo>/tools/utlitsvel/fanga.js' });
await page.evaluate(async () => { window.__uvSnap = await UVFanga.fanga({ raetur: ['<veljari>', …], thema: 'bh2' }); });
```

Vistaðu svo með `browser_evaluate` (`function: "() => window.__uvSnap"`, `filename: "snap.json"`), svo JSON-ið fari
á disk en ekki í samtalið. `raetur` má vera ein rót (heil sýn) eða nokkrar (haus + flipar); striginn verður jafn stór
og þær samanlagt.

## 2. Smíða og sannreyna ÁÐUR en birt er

```
node tools/utlitsvel/smida.cjs --inn snap.json --nafn Rekstrarfelog-haus --titill "Rekstrarfélög · haus" \
     --ut <scratch>/project --eignir eignir.json --forskodun <scratch>/forskodun.html
```

- Tólið telur upp myndir sem þarf að hlaða upp (`upload_asset` á strigann). Skráðu `{ "<upprunaslóð>": "/_blob/<id>" }`
  í `eignir.json` og keyrðu aftur.
- **Sannreyndu eftirmyndina**: þjónaðu `forskodun.html` um leiðarvísun á sama léni
  (`page.route('**/__uv/forskodun.html', r => r.fulfill({ path }))`), taktu mynd og mældu hvern `[data-uv]` á móti
  skyndimyndinni. Frávik yfir 1 px er galli í eftirmyndinni: lagaðu hann áður en Agnar sér hana. Sendu honum báðar
  myndirnar (lifandi og eftirmynd).
- Birtu svo á strigann: `canvas.json` (nýtt `boards`-stak með `"page": "utlit"`, slóðin í `order`), strigaskráin og
  grunnlínan. Lestu `canvas.json` aftur rétt fyrir sendingu; Agnar færir ramma sjálfur.

## 3. Agnar breytir

Hann dregur, breytir stærð, lit, letri og texta á striganum (líka í símaappinu) og segir frá.

## 4. Lesa breytingarnar

Sæktu `project/<Nafn>.dc.html` og `project/uv/<Nafn>.grunnur.json` af striganum (`read_file` með `paths`) og:

```
node tools/utlitsvel/bera-saman.cjs --grunnur <Nafn>.grunnur.json --nu <Nafn>.dc.html
```

Hver lína ber slóð staksins í appinu (`data-uv-src`) og hvað breyttist. Tólið gerir ekki ráð fyrir því hvernig
ritillinn skrifar: það ber saman alla inline-stíla, texta, foreldri, röð, ný stök, eydd og afrituð, og segir „óviss“
þar sem staða er ekki lengur í px (hópur, flex, grid) í stað þess að giska. Lestu þær línur sjálf úr strigaskránni.

## 5. Framkvæma — og sanna að annað stóð kyrrt

1. Sýndu Agnari listann í einni stuttri töflu ef eitthvað í honum er tvírætt (eytt stak, nýtt stak, „óviss“).
   Annars: framkvæmdu.
2. Breyttu AÐEINS línunum í listanum, í reglum þess þema sem grunnlínan nefnir (`thema`), í patchinum sem á stakið.
   Færsla um N px verður að bili, spássíu eða röð í flex/grid — ekki `position:absolute` í appinu.
3. **Skilgreining á „búið“:** smíðaðu staðbundið, vísaðu lifandi bundle á staðbundnu skrána (`page.route`), fangaðu
   sömu rætur aftur og keyrðu ham B:
   ```
   node tools/utlitsvel/bera-saman.cjs --grunnur <Nafn>.grunnur.json --fanga nytt-snap.json
   ```
   Listinn sem kemur út á að vera breytingalisti Agnars og ekkert annað. Rammi sem hreyfðist án þess að standa í
   listanum hans er galli. Athugaðu líka 390 px (skill `simahermir`) ef breytingin snertir bil eða stærðir.
4. Eftir birtingu: fangaðu nýja skyndimynd og skiptu út artboardinu og grunnlínunni, svo næsta umferð byrji á því sem
   er í loftinu.

## Það sem má ekki

- **Engar skyndimyndir, grunnlínur, skjámyndir eða kökur í repó.** Þær bera nöfn, kt, síma og netföng kúnna og repóin
  eru opinber. Scratchpad lotunnar eða `C:\projects\_vinnuskjol`; grunnlínan sjálf býr á striganum.
- Ekki bæta eigin hugmyndum inn í skyndimynd Agnars. Tillaga er SÉR artboard við hliðina (afrit af skyndimyndinni með
  þínum breytingum, sama grunnlína), og ham A má keyra á hana til að sýna honum nákvæmlega hvað hún breytir.
- Ekki framkvæma breytingu sem er ekki í listanum „af því hún fylgdi með“.

## Staðan 10.12.2026

Fyrsta skyndimyndin (haus félags í Rekstrarfélögum, V2, 69 rammar) er á striganum; eftirmyndin mældist innan 1 px á
öllum römmum. Agnar prófaði ritilinn sama kvöld („It works") og leiðin til baka er mæld á þeim raunbreytingum:

- **Dráttur** skrifar nýtt `left`/`top` í px á rammann. Barn sem er dregið út úr foreldri færist í DOM-inu og fær stöðu
  innan nýja foreldrisins (listinn segir „fært í annan ramma").
- **„Fremst"** færir stakið aftast meðal systkina (listinn segir „röð breytt").
- **Suð sem er EKKI breyting** og tólið síar: ritillinn endurskrifar `<path/>` sem `<path></path>`, færir klasagildi
  (myndbakgrunn úr `<helmet>`) inn í inline style á staki sem hann snertir, og bætir við `margin: 0px`.

Komi eitthvað nýtt sem tólið les ekki eða telur ranglega breytingu: bættu því við `rammarUrHtml` í `_uv.cjs` eða
`HLUTLAUST` í `bera-saman.cjs`, og prófi í `test/utlitsvel.test.cjs`. Prófbreytingar Agnars frá 10.12. standa enn á
artboardinu: fangaðu nýja skyndimynd áður en raunveruleg breyting er unnin.
