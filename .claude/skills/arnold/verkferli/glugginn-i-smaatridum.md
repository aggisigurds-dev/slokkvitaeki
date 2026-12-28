# Teikning-glugginn í smáatriðum: útprentun, herbergiskassar, létt eintök í síma

Flutt óbreytt úr agent-skrá Arnolds 24.12.2026. Hvernig glugginn og TurboPaint vinna saman: `teikning-og-turbopaint.md`.

## Útprentun búnaðargreiningar (10.12.2026)
- „Prenta · ein hæð á blaði" (474 `prentaVinnublad(cid, r, 1)`, `data-a="prenta-1"`, 28.12.2026) er aðaltakkinn: A4 þversum, hver hæð
  fyllir sitt blað, taflan við hliðina eða undir eftir hlutfalli teikningar. Skurður hæðarinnar (`skurdur`) ræður hvað prentast.
- „Prenta · skýrsla með texta" (`data-a="prenta-haedir"`) prentar ALLAR hæðir, hverja á sínu blaði þversum.
- Teikningasett: `&sida=N` í `image_url` velur síðuna. 456 hunsaði hana til 28.12.2026 og prentaði síðu 1 (Tjarnarvellir 3). Próf: `test/bgr-prent-haed.test.cjs`.
- „Prenta · 3 hæðir á blaði" (474 `prentaVinnublad(cid, r, 3)`): vinnublað A4 þversum, yfirlit fremst, ALLAR hæðir Teikningar (blað greiningarinnar
  þar sem heitið passar, annars teikningin sjálf). Hakið „Útgangar (ÚT)" ræður teikningum, yfirliti og prentun (Vidmot
  `bunadargreining.sja_ut`). Agnar vill engan textalista yfir útganga í útprentun.

## Herbergiskassar á Teikningu (557, 10.12.2026)
- Merki-ræman: „Herbergi / íbúð" (sign `herbergi`). Á merkinu: `nr`, `stada` (eftir / yfirfarid / verkstaedi / lokad), `stadaKl`.
- Bank breytir stöðu (Eftir → Yfirfarið → Verkstæði → Lokað → Eftir), hald (0,55 s) = gluggi fyrir númer og stöðu,
  tvíbank = losar kassann til að draga hann. Læstur kassi færist aldrei; dráttur á honum færir teikninguna.
- Vistast í `teikning_bord.haedir[].markers` um 433 vistaAdThjoni. Talning hæðar og húss neðst til vinstri.
- Prentun búnaðargreiningar (474) sýnir kassana aðeins á hæðum án greiningarblaðs (blöð greiningarinnar bera eigin merki).

## Létt eintök teikninga í síma (558, 10.12.2026)
- Hver teikn-mynd `.info`-slóð á WebP q70 eintak í SÖMU pixlastærð: `turbopaint/teikningar-mynd/<host>/<skráarnafn án .info>-l70.webp`
  (0,4–1 MB í stað 2,3–3,2 MB). Hnit (merki, skurður, veggir, kassar) standa því óbreytt. Regla slóðarinnar: `TeiknLett.slod(url)`.
- Sími/spjaldtölva (`TeiknLett.simi()`): 435 bindSrc sækir eintakið, JPEG-ið til vara; vigur-PDF ekki endurteiknað ofan á. Hinar
  hæðirnar sóttar í bakgrunni. 456 forskoðun (spjöld 474) notar eintakið aðeins í síma, eitt í einu og bíður meðan Teikning er opin.
- 438 sækir TIF/PDF-frumrit í síma fyrst við djúpa þysjun (> 1,6 skjádílar á mynddíl), áður við ~1,4×.
- TÖLVA = FULL GÆÐI alls staðar (Agnar: „vill top gæði í tölvunni"), líka forskoðun og útprentun. Létt-fyrst-og-svo-full var
  prófað og HAFNAÐ: á 100 Mbps fyrsta hæð 2,8 → 3,5 s; tölvan bíður eftir afkóðun 26 MP, ekki niðurhali (~0,2 s).
  Tölvan smíðar eintak sem vantar (vinnuþráður, x-upsert:false). 294 af 296 forsmíðuð 10.12.2026; 2 náðust ekki úr skjalasafni.
  24.12.2026: innflutt blöð (15.–23.12) höfðu ekkert eintak því engin tölva hafði opnað þau; 155 forsmíðuð. Eftir fjöldainnflutning þarf að smíða þau.
- Hýsing mæld frá Íslandi: Supabase-geymsla = Cloudflare í Keflavík (fyrsta bæti 0,07–0,16 s); teikn-mynd = Netlify Frankfurt (0,22–0,55 s).
- 374: „Veldu teikningu" opnast sjálft fyrst eftir 30 s án raðar þjónsins (var 10 s — spratt upp yfir teikningu í síma).
  375: í síma hleðst sama myndin ekki aftur við röð þjónsins (`skerpist` ósatt þegar 558 á við).
- Eftir stendur (mælt, CPU-snið 4× hægt): fyrsta opnun 8–18 s er aðalþráðurinn, ekki myndirnar — _renderCanvas (floorplanfix)
  teiknar allan strigann (~0,9 s), 383/433 lesa getBoundingClientRect í rammalykkjum (~0,7 s), birtuskilaskanni rennir yfir allt DOM (~0,4 s).
