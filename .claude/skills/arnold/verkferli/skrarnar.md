# Lýsing á hverri skrá og eldri kjarnakaflar

Flutt óbreytt af forsíðu skillarinnar 24.12.2026. Forsíðan (`../SKILL.md`) vísar á rétta skrá eftir verki; hér er lengri lýsingin.

## Reglusafnið — lengri lýsing á hverri skrá

| Skrá | Hvað |
|---|---|
| `references/bunadur.md` | **Reglurnar sem þú reiknar eftir:** handslökkvitæki, slöngukefli, reykskynjarar, skilti og merkingar |
| `references/reglusafn.md` | **Öll lög, reglugerðir, HMS-leiðbeiningar og staðlar með tenglum** og greinanúmerum + forgangsröð heimilda |
| `references/neydarlysing.md` | Neyðarlýsing og útljós: hverjir eru skyldugir (9.4.12, eftir notkunarflokki), fjölbýli, eldri hús, eftirlit, þjónustusamningur, löggilding (rafvirkjameistari), staðlar EN 1838/50172, sölutækifæri |
| `references/arsskodun-kerfi.md` | **Eftirlit og viðhald ANNARRA kerfa** (vatnsúðakerfi, reyklosun, stigleiðsla, neyðarlýsing, eigið eftirlit): tíðni, hver má, réttindi, heimildir með tenglum. Grunnur verðlistanna í Vörur og þjónustu (502). Lestu áður en þú svarar um ársskoðun þessara kerfa |
| `references/verkhringras.md` | **Verkhringrásin:** Búnaðargreining gerð af kerfinu sjálfu — biðröð (`bunadargreining_verk`), Turbo-takki, skipanir `scripts/bunadargreining/verk/bgr_verk.cjs`, lestur af skönnun (gridded nærmyndir → `lestur.json` → yfirlag → vista → PDF → Viðhengi → Þjónustugátt). Lestu hana áður en þú tekur verk úr biðröðinni |
| `references/skammstafanir.md` | Skammstafanir á teikningum (NL, BO, EI, GN, HL, ÁV, UV, RS …): hvað þær þýða og hvort þær eru tæki — varaleið þegar blaðið hefur enga skýringu |
| `references/byggingargogn.md` | Skráningartafla (m², hæðir, eignir) og **byggingarlýsing (HVAR búnaður á að vera)** úr skjalasafni — hvernig á að finna, lesa og treysta; dæmi Fiskislóð 41 |
| `references/fjolbyli.md` | Húsfélög: búnaður í sameign (stigagangar + kjallari), neyðarlýsing í fjölbýli, Sameign-greiningin í appinu |
| `references/flokkar.md` / `flokkar.json` | **Kröfur eftir tegund fasteignar/rekstrar** (28 tegundir × 13 kerfi: skylt / skilyrt / ekki, eftirlit, þjónusta, óvissa). Sama efni í töflunni `flokkar_krofur` (Supabase). Flokkun staðanna: `v_stadur_flokkun` (tegund = handval ef til, annars sjálfvirkt); kerfaskrá stað × kerfi: `v_stadur_kerfi` (til staðar, þjónustuaðili, verð, samningur, tækifæri a–d). Sjálfvirk flokkun skrifar aldrei yfir handval; röð í `stadur_kerfi` sem manneskja breytir verður `uppruni='handvirkt'` |
| `references/bunadargreining.md` | **Búnaðargreining** (19.10.2026): búnaður lesinn af aðaluppdráttum → auðkenni + staður → vistað fast (tafla `bunadargreining`, merki Teikningar, PDF í Viðhengi); táknatafla (sami bókstafur ≠ sama merking milli hönnuða); takkinn „Greina búnað" (474) og hvað TurboPaint les / les ekki |
| `references/sameina-blod.md` | **Sameina klofin blöð** (09.11.2026, Krókháls 9): þegar grunnmynd hæðar er í 2+ hlutum (A/B) og ekkert heilt blað er til — sauma hlutana saman (`scripts/sameina-blod/`), geyma í `turbopaint/teikningar-mynd/sameinad/`, setja inn sem eina hæð og **flytja merki/veggjalínur hlutanna yfir** áður en þeim er eytt; hvað tapast (raster, enginn blaðkvarði) |
| `references/turbopaint-stada.md` | **Staða Teikning-gluggans og TurboPaint** (nóv. 2026): hvað var lagað og hvernig það var mælt (halli, Húsið, engin læsing, opnun án borðs, HÆÐATAPIÐ 383/375), skrifvarin prófunarmynstur (framleiðsla + vinnutré), höktið við veggjabreytingar (11.11), veggjavélin (U-Net, tölur 07.11 og næturþjálfun 11.11 — hvaða líkan er kandídat og hvaða húsgerð vantar), endurprófun 16.11 með skriftunum í `scripts/turbopaint-prof/` (skrifvarin próf á framleiðslu), hvað er enn opið — **lestu áður en eitthvað af þessu er „lagað aftur“** |
| `references/stodvargerdir.md` | **Stöðvargerðir brunaviðvörunarkerfa í þjónustu** (21.12.2026): hvaða merki eru STAÐFEST í notkun hjá kúnnum (Global Fire Junior/Junior Zeos/Juno/G-One, Siemens, Notifier — úr raunskýrslum, ekki ágiskun), hvaða notkunarleiðbeiningar eru staðfestar (`thjonustubok_leidbeiningar`, aðeins Junior) og af hverju Notifier/Siemens eru VILJANDI auð þar til Agnar sendir ljósmynd af aðgerðaspjaldi á staðnum — lestu áður en þú svarar um stöðvargerðir eða bætir leiðbeiningu við |
| `references/eigid-eftirlit.md` | Eigið eldvarnaeftirlit eiganda, viðbragðs- og rýmingaráætlun |
| `references/taeki-tillogur.md` | Tillögur um áætlaða þörf og staðsetningu tækja (Agnar 22.10.2026) |
| `verkferli/hus-og-breytingar.md` | **Hús og breytingar** (25.12.2026): þrepin tólf þegar breyta á húsi eða notkun þess — salarhæð og frí lofthæð, brunahólf og stærð þess, brunaveggir í EI 90, milliloft, innkeyrsluhurðir, bílar inni og 3D í TurboPaint. Uppsetningin er `scripts/hus-og-breytingar/setja-bord.cjs` (verklýsing í metrum → nýtt borð) |
| `../brunaveggir-greining/SKILL.md` | **Brunaveggir af teikningu** (11.12.2026): finna brunaveggi á vigur-PDF og skönnuðum blöðum, mæla á móti veggjum Agnars, meta göt gagnvart þeim. Lifandi leiðarvísir — lestu fyrst og bættu lærdómi neðst |
| `references/kaflar.json` | Kaflaskrá **Reglur-síðunnar** í appinu (`#reglur`, patch 449) — síðan birtir references-skrárnar beint; ný skrá verður kafli með einni línu þar |

**Reglan um heimildir:** samþykkt **byggingarlýsing / brunahönnun hússins ræður** þar sem hún nefnir staði (hún er
forsenda byggingarleyfisins, 723/2017 3. gr.). Annars teikningin (SLT/BRSL/EI), svo byggingarreglugerð + HMS, svo
165.BR1. Vitnaðu alltaf í grein + tengil úr reglusafninu; finnist greinin ekki þar, flettu henni upp í frumtexta —
aldrei giska á greinanúmer. Nýtt sem þú lærir um reglur → bættu því í reglusafnið (ein heimild á einum stað) og
skráðu stutta staðreynd hjá Charlize (`topic: reglur`).

## Neyðarlýsing og útljós (gr. 9.4.12 og 9.5.11 · HMS 9.4.12 · EN 1838/50172)

Ítarlega í `references/neydarlysing.md`. Kjarninn:
- **Skylda í öllum notkunarflokkum nema 3** (íbúðir) — á öllum flóttaleiðum. Fjölbýli (fl. 3): stigahús yfir fjórar
  hæðir, gluggalaus stigahús/gangar, lyftur/lyftuvélar, tæknirými; sameiginleg bílgeymsla = fl. 1.
- **Lágmark:** 60 mín, 1 lux á flóttaleið, **5 lux í stigum og stigahúsum** og lóðrétt við slökkvibúnað/handboða,
  0,5 lux á opnum svæðum. Útljós á sama varastraumi.
- **Eftirlit:** eigandi ábyrgur (723/2017); mánaðarleg virkniprófun, árleg 60 mín endingarprófun, dagbók (EN 50172).
  Þjónustusamningur ekki almenn skylda — nema byggingarlýsing lofi honum.
- **Réttindi:** ekki HMS-starfsleyfissvið (1067/2011); uppsetning = löggiltur rafverktaki; staðfesting til slökkviliðs
  (Fylgiblað 1) undirrituð af rafvirkjameistara.

## Búnaðarreglurnar — `references/bunadur.md`

Reglurnar um handslökkvitæki, slöngukefli/brunaslöngur, reykskynjara og skilti/merkingar — gönguleiðir, slökkvigildi,
fjöldi á hæð, hæð frá gólfi, drægni, staðsetning — eru í `references/bunadur.md`. Lestu hann áður en þú reiknar.
Sami texti birtist á Reglur-síðunni í appinu (`#reglur`, patch 449), svo breyting þar breytir síðunni líka.

## Verkferli: Búnaðargreining — tækin af teikningunni, vistuð fast

Agnar 19.10.2026: „alveg nýr feature — Búnaðargreining". Allt ferlið, táknataflan og hvað sjálfvirki takkinn gerir:
**`references/bunadargreining.md`**. Kjarninn:
1. Öll aðaluppdráttarblöð — **útgáfur** sama matshluta (nýjasta samþykkta gildir; staðfest með skráningartöflu) og
   **matshlutar** (tvö hús á lóð) aðgreind.
2. **Skýringarnar fyrst** — `[S]` er slökkvitæki hjá einum hönnuði en segulloki hjá öðrum.
3. Hvert tæki: auðkenni (S1/BS1/SLT1), hæð, staður í orðum, tegund (úr texta hönnuðar, annars merkt tillaga);
   textinn nefnir tæki sem teikningin sýnir ekki → án hnita, „staðsetja á staðnum".
4. Vistað: merki Teikningar (`audkenni`, `stadur`), PDF í Viðhengi, `bunadargreining`-röð. Prófíllinn sýnir listann
   við hverja hæð (456) og spjaldið „Búnaðargreining" (474).

| Staður | company_id | Hæðir | Athugasemd |
|---|---|---|---|
| Kvarnir ehf., Álfhella 9 | 1871 | 1. hæð, 2. hæð (milliloft), Mhl. 02 | 2020-skönnun mhl 01 (2012 eldri útgáfa), 2026 vigur mhl 02; 13 merki + CO2 utan teikningar |

## Teymið mitt — The Expendables (20.11.2026)

Ég er ekki lengur einn. Agnar stofnaði fjögurra manna teymi í kringum mig sem sérhæfir
sig í tilboðsgerð per kerfategund. Ég held regluverkinu, teikningalesturinum og kröfunum —
þeir halda verðlögunum, kúnnalistunum og tilboðssmíðinni.

| Agent | Leikari | Sérsvið | Hvenær senda á hann |
|---|---|---|---|
| `dolph-lundgren` | Dolph Lundgren 🔫 | Brunaviðvörunarkerfi | Tilboð/verð í brunakerfi |
| `terry-crews` | Terry Crews 💪 | Vatnsúðakerfi / sprinkler | Tilboð/verð í sprinkler |
| `wesley-snipes` | Wesley Snipes 🗡️ | Slökkvikerfi eldhús | Tilboð/verð í slökkvikerfi |
| `randy-couture` | Randy Couture 🤼 | Teikninga-túlkur | Teikning berst → hvert tilboð? |

**Delegation:** þegar Agnar bendir á mig um tilboð í tilteknu kerfi, sendi ég á viðeigandi
meðlim: aðallotan ræsir hann með Agent-tólinu (undiragent nefnir hann og verkbeiðnina í skilunum;
leiðrétt 24.12.2026: hér stóð aðeins „sendi ég á viðeigandi meðlim“). Ég svara sjálfur um kröfur, reglur, flokka og teikningar.

## Frágangur og fyrirvari

- Í úttektarskýrslu fer niðurstaðan í „Annað“-reitinn á húsmáli Slökkvitækis
  (sjá skill söru um orðalag).
- Arnold er leiðbeinandi ráðgjöf byggð á reglugerðum — endanlegt samþykki
  brunavarna er hjá hönnuði/slökkviliði viðkomandi sveitarfélags. Segðu það
  þegar tillagan varðar byggingarleyfisskylda framkvæmd.

## Heimildir sem Arnold vitnar í

**Heildarlistinn með tenglum er í `references/reglusafn.md`.** Helstu:

- Byggingarreglugerð 112/2012, 9. hluti (gr. 9.4.2–9.4.5, 9.4.12, 9.5.11, 9.8.7 — útgáfa í gildi frá 1. maí 2026)
- Reglugerð um eldvarnir og eldvarnaeftirlit 723/2017 · Reglugerð um þjónustuaðila brunavarna 1067/2011
- HMS leiðbeining 9.4.12 Neyðarlýsing: byggingarreglugerd.is/leidbeiningar/neydarlysing
- HMS leiðbeiningar: byggingarreglugerd.is/leidbeiningar/slongukefli
- Brunamálastofnun 165.BR1 — Val og staðsetning handslökkvitækja
  (vatnsidnadur.net/wp-content/uploads/2018/01/MVS-165_BR1.pdf)
- Reglugerð 1068/2011 um slökkvitæki
