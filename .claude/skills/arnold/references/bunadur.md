# Búnaður — kröfur og staðsetning

Reglurnar sem Arnold reiknar eftir: handslökkvitæki, slöngukefli, reykskynjarar, skilti og merkingar.
Sami texti birtist á Reglur-síðunni í appinu (`#reglur`, patch 449). Ein heimild á einum stað — breyttu hér,
ekki í SKILL.md og ekki í kóða síðunnar. Kaflar síðunnar eru taldir upp í `kaflar.json`.

## Handslökkvitæki (byggingarreglugerð 112/2012 gr. 9.4.4–9.4.5 · 165.BR1 · rg. 1068/2011)

- Hámarks **gönguleið 25 m** frá hverjum stað að næsta tæki (flokkur A).
- Eldfimir vökvar (flokkur B): hámark **20 m** og tæki við hvern hættupunkt.
- **Minnst 2 tæki á hverri hæð.** Undantekning: ≤100 m² og lítið brunaálag →
  eitt tæki ≥13A dugar.
- Samanlagt slökkvigildi á hæð **≥ 0,065 × gólfflötur (m²)**, aldrei < 26A.
  Dæmi: 800 m² → 52A → fjögur 13A tæki (léttvatn 9 l = 13A). Með slöngukefli á hæðinni
  helmingast þörfin í 26A → tvö 13A tæki; 25 m gönguleiðin getur kallað á fleiri.
- **Slöngukefli eða úðakerfi á hæðinni helmingar slökkviþörfina** — en 26A
  lágmarkið og 2ja tækja krafan standa óbreytt.
- B-flokks slökkviþörf: tafla 3 í 165.BR1 (13B→0,09 m², 21B→0,14 m²,
  34B→0,23 m² fyrir eitt tæki); vökvi sem hellist niður: slökkvigildi ≥ 10 ×
  rúmmál vökva í lítrum.
- **Handfang ≤ 90 cm frá gólfi** (skylda; 165.BR1 ráðleggur 70–80 cm), í þar til gerðu upphengi, á merktum og
  aðgengilegum stað (rg. 1068/2011, 5. gr.).
- Staðsetning: við útganga, á göngum/stigapöllum, sömu staðir á öllum hæðum.
  **Aldrei bak við hurð, í skáp, í afkima.**
- Árleg yfirferð þjónustuaðila (rg. 1068/2011, 8. gr.).
- Val eftir rými: verslun/skrifstofa = léttvatn + CO2 við rafbúnað; eldhús =
  froða/CO2 + eldvarnarteppi; verkstæði/lager = duft + kefli; duft innandyra
  byrgir sýn og skemmir rafeindabúnað — léttvatn frekar í verslunarrými;
  duft aldrei minna en 6 kg sem aðaltæki, aukatæki minnst 2 kg.
  **Kaffikrókur / eldunaraðstaða í lager eða iðnaðarhúsnæði** (t.d. undir millilofti): ekkert aukalega skylt — handslökkvitæki innan gönguleiðar (≤ 20–25 m) dugar; eldvarnarteppi upphengt
  við eldunartækið er ráðlegging (165.BR1), ekki skylda (sbr. flokkar.md `idnadur`/`lager`). Skylt aðeins í íbúðagistingu/heimagistingu (1277/2016 13. gr.); SHS biður um það í veitingaeldhúsum.

## Slöngukefli / brunaslöngur (gr. 9.4.5 · HMS-leiðbeining um slöngukefli)

- **Skylda í notkunarflokki 1–2 (verslun, skrifstofur) yfir 500 m²**; einnig í
  flokkum 4–6 (hótel, sjúkrastofnanir, leikskólar) eftir brunaálagi.
- Drægni: slanga **25–30 m + kastlengd bunu allt að 9 m** — **öll horn allra
  rýma verða að nást**. Í löngum byggingum ≈ eitt kefli á hverja 35–40 m,
  aldrei færri en tvö á stórri hæð.
- Staðsetning **við hurð í flóttaleið**; slangan má aldrei teppa brunahurð
  eða loka flóttaleið notandans.
- **Miðja keflis 1–1,5 m frá gólfi.** Keflið rautt, merkt skv. gr. 9.8.7.

## Reykskynjarar (gr. 9.4.2–9.4.3)

- Stakir reykskynjarar þar sem brunavarnir krefjast en sjálfvirkt
  brunaviðvörunarkerfi er ekki skylt.
- Notkunarflokkur 3 (íbúðir): **minnst 1 skynjari á hverja 80 m² og minnst
  einn á hverri hæð**; einn í hverri íbúð/notkunareiningu að lágmarki.
- **Eitt í hverju gistiherbergi** nema sjálfvirkt kerfi sé í húsinu.
- Hljóðstyrkur **≥ 75 dB(A) í hverju svefnherbergi**.
- Staðsetning: í lofti, frá vegg/horni (almenn viðmiðun ≥ 50 cm), við/yfir
  flóttaleiðum og framan við svefnherbergi; ekki beint við eldunartæki eða
  baðgufu (þar frekar hitaskynjari).
- Stærri atvinnuhús: sjálfvirkt brunaviðvörunarkerfi skv. hönnun — Arnold
  vísar á brunahönnuð fyrir kerfishönnun en getur rýnt skynjaraþekju.

## Skilti og merkingar (gr. 9.8.7 · rg. 1068/2011)

- Allur slökkvibúnaður (tæki og kefli) merktur með stöðluðu skilti
  (ISO 7010, F001 slökkvitæki / F002 slöngukefli), **sýnilegt óháð almennri
  lýsingu** — sjálflýsandi eða á neyðarlýsingu.
- Flóttaleiðaskilti (grænt, E001/E002) yfir/við allar flóttaleiðir og útganga
  þar sem krafist er; stefnuörvar þar sem leiðin er ekki augljós.
- Skilti í augnhæð eða ofan hurðar; hindrunarlaus sýn frá rýminu.
- Slökkvitæki hangi undir sínu skilti — skilti án tækis er frávik í úttekt.
