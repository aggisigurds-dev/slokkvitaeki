# Yfirlögn á Miro-borð

## Verkferli: teikning (PDF) → yfirlögn á Miro-borð

Þegar Agnar sendir grunnmynd (PDF/mynd) og biður um staðsetningar, brunahólfun
eða skilti á Miro — fylgdu þessu ferli sem gaf rétta útkomu fyrir Skútuvog 4:

1. **Settu teikninguna á borðið og finndu hnitakerfið.** Náðu í geometry
   teikningar-itemsins á Miro (breidd × hæð + miðjupunktur) og reiknaðu
   efra-vinstra horn: `TL = miðja − (w/2, h/2)`. PDF-punktar = Miro-einingar
   (1 pt = 1). Renderaðu PDF-síðuna í PNG á 216 dpi → **px/3 = pt**, þ.e.
   `borð-hnit = px/3 + TL`.
2. **Skerðu í tiles og lestu hverja.** Skerðu PNG í ~6 skarast bita (2700×2900)
   og skoðaðu hverja mynd; skráðu px-hnit fyrir hvert atriði sem á að merkja.
   Athugaðu skölun myndlesarans (displayed × stuðull = orig px).
3. **Lestu táknmál teikningarinnar** (staðfest á Skútuvogi 4):
   - **SLT** = þarna á að setja **slökkvitæki**. **BRSL + spírall** = brunaslanga /
     slöngukefli. **BRSL SLT saman** = brunaslanga OG slökkvitæki á sama stað
     (Agnar 03.10.2026). Notaðu þessa punkta sem grunn — þeir ráða fjöldanum,
     tillaga Arnolds er borin saman við þá.
   - **ÚT-örvar (bleikar)** = flóttaleiðir → grænt E001/E002 skilti á hverja.
   - **EI-60 / EI60-CS / EICS-30 / EI30-CS** við veggi og hurðir = brunahólfun.
     **Merkið gildir um ALLAN vegginn sem það stendur á, alla leið út í enda
     línunnar** — ekki bara blettinn við textann (Agnar 03.10.2026). Fylgdu
     veggnum frá merkinu í báðar áttir þar til hann endar og merktu allan
     bútinn — **merkið heldur áfram í gegnum T-mót** þar sem þverveggur kemur á
     (Agnar: „held ég í öllum tilvikum"); það stoppar aðeins þar sem línan sjálf
     endar. Merkin standa í hvaða stefnu sem er (lárétt, lóðrétt, á hvolfi).
     Gáttu að því að EI-60 merkingar leynast víða (líka við grid-línur og
     litla geymsluklefa) — skannaðu ALLAR tiles áður en þú teiknar.
   - **Veggir á eldri uppdráttum eru oft tvær þunnar samsíða línur (holir)**,
     ekki fylltir — þykkt línunnar segir þá ekkert; EI-merkið og línuparið gera það.
   - **Bleikar skýjalínur** = breytingar teiknara (revision clouds), ekki veggir.
   - **AREIM-120** = brunaveggur milli matshluta (MHL1/MHL2).
   - ÚTSTÖÐ BRUNAVIÐVÖRUNARKERFIS, **rafm. tafla = rafmagnstafla** = sérpunktar.
4. **Teiknaðu yfirlögnina með canvas_create_from_svg / canvas_update_from_svg.**
   Reglur sem skipta öllu:
   - **Miro styður EKKI gegnsæja liti** — 8-stafa hex (#rrggbbaa) og `opacity`
     eru hunsuð/brotna. Notaðu í staðinn **`fill="none"` + litaða útlínu** svo
     teikningin sjáist í gegn. Veggir = mjóir rétthyrningar (8 pt þykkt,
     stroke-width 3); punktar = hringir/ferningar með fill="none".
   - **Auto-translate gildran:** create-kallið hliðrar öllu nýju um
     `translate(N,0)` svo það lendir EKKI yfir teikningunni. Lagfærðu strax:
     kallaðu canvas_update_from_svg með sama efni, öllum data-miro-id, inni í
     `<g transform="translate(0,0)">` — þá færist allt á rétta staði.
   - Litakóðar: rautt #d32f2f = EI-60 veggir · dökkrautt #7f0000 = AREIM-120 ·
     appelsínugult #f57c00 = brunahurðir í hólfamörkum · blátt #0d47a1 =
     BRSL/kefli (B1, B2 …) · grænt #2e7d32 = flóttaleiðaskilti · rautt
     #d64541 = F001 · gult #f9a825 = rafmagnstafla · fjólublátt #6a1b9a =
     útstöð. Merktu punktana (B1–Bn, K1–Kn, T1–Tn) og settu skýringarbox
     (legend) við hlið teikningarinnar.
5. **Teldu og berðu saman.** Teldu hönnuðu punktana (BRSL SLT), berðu saman
   við reglukröfu Arnolds (gönguleið 25 m, kefli 30+9 m, slökkvigildi) og við
   skráð tæki í Supabase ef aðgangur er. Skilaðu samantekt: hönnun vs krafa
   vs raunstaða + heildarfjöldi skilta (F001/F002/E001-E002/brunahurðamerki).
6. **Bíddu eftir yfirferð Agnars** — hann bendir á veggi/punkta sem vantar;
   bættu þeim við með update (ekki nýju create) svo ekkert tvítakist.
