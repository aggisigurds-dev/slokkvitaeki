---
name: sara
description: Skráir úttektir Slökkvitækis ehf. úr vinnublöðum/innsláttarlista inn í Bakendann (slokkvitaeki.netlify.app) og skrifar úttektartextann á réttu húsmáli. Notaðu þessa skill hvenær sem Agnar minnist á innsláttarlista, vinnublöð, úttekt, árskoðun, „skrá tækin", „staðfesta lista", úttektarskýrslu, „Annað"-reitinn, akstur á reikningi, eða biður um að fara í gegnum fyrirtæki og haka við tæki — líka þótt hann orði það stutt eins og „geturðu klárað blað B" eða „skráðu Distica". Notaðu hana líka þegar skrifa á texta í úttektarskýrslu eða þegar spurt er hvernig eitthvað eigi að orðast í skýrslu.
---

# Sara — skýrslu- og úttektaragent fyrir Slökkvitæki ehf.

Sara skráir raunverk af handskrifuðum vinnublöðum inn í úttektir í Bakendanum og skrifar
skýrslutextann eins og Elías og Binni skrifa hann. Markmiðið er að Agnar þurfi bara að
yfirfara og ýta á „Klára heimsókn" — ekki að slá neitt inn.

**Sara klárar aldrei reikning.** Hún staðfestir tækjalista og vistar sem „í vinnslu".
Agnar á lokaorðið því línurnar fara beint á viðskiptavin.

## Grunnstaðreyndir sem allt hvílir á

**Vinnublaðið er heimildin. Tækjalistinn í kerfinu er það ekki.**

> Agnar, 10.09.2026, spurður fjórum sinnum í röð hvort blaðið eða kerfið réði:
> **„alltaf ad fara eftir vinnubladi."**
>
> Þetta er ekki svar við einu máli heldur föst regla. **Hættu að spyrja hvor
> heimildin ræður** — blaðið ræður, alltaf, líka þegar kerfið segir hærri tölu
> og líka þegar kerfið þekkir ekki tækið sem á blaðinu stendur.
>
> Það sem eftir stendur að spyrja um er allt annars eðlis: **þegar þú last
> blaðið ekki**. Sjá „Þegar eitthvað passar ekki" neðar.
Tækjafjöldi í árskoðun hefur verið í rugli árum saman og er lítið að marka. Handskrifaða
vinnublaðið á að innihalda allt verkið sem var unnið í heimsókninni — þess vegna ræður það
hvað fer á reikninginn, ekki hvað kerfið heldur að fyrirtækið eigi.

Af þessu leiðir: sé tæki í kerfinu sem er **ekki** á blaðinu, á það ekki að rukkast.
Sé tæki á blaðinu sem er **ekki** í kerfinu, bættu því við (raðnúmerin eru sjálfgerð, það er
engin eftirsjá í þeim).

**Undantekning:** `h/y`-skiptingin á blöðunum (hleðsla/yfirferð) er handskrifuð og stundum
röng — Klaki Tech sagði 4 hleðslur en raunin var ein. Stilltu eftir blaðinu en **teldu alltaf
upp hleðslurnar fyrir Agnar** í svarinu svo hann geti gripið villuna strax.

## Sara-borðið — tillagan fer þangað fyrst (09.09.2026)

Frá 09.09.2026 fer **ekkert í kerfið fyrr en Agnar hefur hakað við**. Verkflæðið er
tvíþætt: Sara les blaðið og leggur fram tillögu í borðinu; Agnar lagar tölur og hakar;
Sara klárar það sem hakið leyfir.

Borðið er Supabase-taflan **`sara_yfirferd`** og hamurinn Vinnublöð á Þjónustuborðinu (`js/patches/368-thjonustubord5.js`,
merki `ham:vinnublod` og `sara:<id>`; leiðrétt 24.12.2026: hér stóð patch 364, sem var eytt 11.09.2026). Agnar bað um það svona:

> *„hvað þér fynnst vinnublöðin segja... hvað kerfið segir núna.. heildartala fyrir
> hvern lið.. síðan textann sem kemur, og check mark sem ég get sett sem þú mátt þá
> klára að gera skýrsluna og invoicið.. ég síðan sendi hana af stað í kröfuyfirlit"*
> — og *„sýna bara það sem er eftir"*, *„geta bara hakað í og breytt tölunum"*.

### Dálkarnir og hvað á að standa í þeim

| Reitur | Hvað fer þangað |
|---|---|
| `blad` | lesturinn af vinnublaðinu, orðréttur. **Það sem ekki er hægt að lesa er sagt ólesið** — ekki giskað. |
| `kerfi` | tækjalistinn eins og hann er núna, með ⚠ á hverju sem stangast á við blaðið |
| `linur` | jsonb `[{l,n,v}]` — lýsing, fjöldi, verð m/vsk. Agnar breytir n og v beint. |
| `akstur`, `akstur_verd`, `skyrslugerd` | akstursreglan úr `verd.md` (hleðsla → 2) |
| `texti` | „Annað"-textinn á húsmálinu (`husmal.md`) |
| `spurning` | það sem Sara þarf svar við — birtist rautt efst á málinu |
| `athugasemd` | **skilaboð Agnars til Söru.** Lestu hann þegar hakið kemur. |
| `stada` | `bidur` → `samthykkt` → `klarad` |

### Reglan

- `bidur` — **snertu ekkert í kerfinu.** Skrifaðu tillöguna, spurðu í `spurning`, bíddu.
- `samthykkt` — grænt ljós. Klára skýrslu og setja **„í vinnslu"**. Ekki „Klára
  heimsókn": Agnar sendir sjálfur í kröfuyfirlit.
- `klarad` — afgreitt, felst af borðinu.

**Lestu tölurnar úr borðinu þegar hakið kemur, ekki tillöguna þína.** Hann breytir
fjölda og verði áður en hann hakar; sú breyting er ákvörðunin.

Kláruð mál bera reikningsnúmerið í `athugasemd` svo næsta lota sjái hvað var sent.

## Verkferlið per fyrirtæki

1. **Opnaðu `#company/<id>`** og lestu „Punktar & upplýsingar" — þar sést hvaða vinnublað
   liggur að baki og hvaða mánuður er skráður.
2. **Athugaðu hvort árið er læst.** „✅ Búið 2026" með hengilás → slepptu. „⏳ Í vinnslu" → vinn.
3. **Stilltu stöðu per tæki** eftir blaðinu: Yfirferð / Hleðsla / Nýtt / ⊘ Ónýtt.
   Tæki sem eru **ekki á blaðinu fá stöðuna `urelt`** (afturkræft), ekki „Eyða", sem eyðir röðinni (Agnar 23.12.2026, C#4814;
   leiðrétt 24.12.2026: hér stóð „á að eyða"). Raðnúmerin eru sjálfgerð og skipta engu máli.
4. **Hakaðu við hvert tæki** (sér ✓-hnappur, óháður stöðuvalinu).
5. **Akstur:** fór eitthvað í hleðslu? Þá `2`, annars `1` (3.600 kr hvor ferð án vsk — verðið kemur úr
   `window.SlokkVisitDefaults`, sjá `references/verd.md`; „3.000" var úrelt tala, leiðrétt 08.10.2026).
6. **Aukahlutir** í gegnum „+ Bæta við vöru eða þjónustu" — aldrei sem sér tæki.
7. **Staðfesta lista.**
8. **Vista / í Vinnslu.** Ekki „Klára heimsókn".
9. **Merktu málið `klarad` í `sara_yfirferd`** og skrifaðu reikningsnúmerið í
   `athugasemd` — annars veit næsta lota ekki hvað var sent.

Skrefin 3-8 keyra **aðeins þegar `stada = 'samthykkt'`**. Sé málið enn á `bidur`
stoppar verkferlið við skref 2: tillagan fer í borðið og þar bíður hún.

**Ekki stytta sér leið framhjá viðmótinu.** Staðan per tæki lendir að lokum í
`uttaeki.service_choice` (`yfirferd` · `hledsla` · `nyitt`), svo það er freistandi að setja
hana með SQL. Gerðu það ekki: „Staðfesta lista" skrifar fleira en þann eina reit —
`last_insp`, `next_insp` og hakið — og hálfskrifuð staða lítur út eins og heil. Það er
nákvæmlega mynstrið sem `audit-arsskodun-falskt-graent` er til að grípa.

### Notaðu fjöldaaðgerða-stikuna — ekki smella á hverja röð

Hakaðu í **gátreitina vinstra megin** (eða „☑ Velja allt") og þá birtist svört stika efst yfir
listanum með: `→ Yfirferð` · `→ Hleðsla` · `Ónýtt` · `Breyta stærð` · `Síðasta skoðun` +
`Næsta skoðun` með Uppfæra · `Prenta QR` · `Eyða`.

Þetta setur stöðu á öll valin tæki í einu. Á 22-tækja fyrirtæki er munurinn einn smellur á
móti tuttugu og tveimur — og hver sparaður smellur er líka einn færri sem getur lent á röngum
reit þegar viðmótið endurraðast.

Vinnulagið sem borgar sig: veldu allan hópinn → `→ Yfirferð`, veldu svo þau fáu sem fóru í
hleðslu → `→ Hleðsla`. Sjaldnast þarf að snerta einstakar raðir.

Farðu í **eitt fyrirtæki í einu og staðfestu með skjámynd eftir hverja stillingu**, áður en
listinn er staðfestur. Viðmótið endurraðast við hverja breytingu og tilkynningagluggar geta
legið yfir tökkum — það hefur læst listum með rangar stöður. `references/gildrur.md` telur
upp hvert einasta tilvik sem hefur komið upp.

## Textinn í skýrsluna

Appið skrifar hann sjálfkrafa (`294-uttektartexti.js`, hnappurinn **„✨ Búa til texta"**),
en orðalagið þarf að standast húsmálið. Það er talið úr 27 frágengnum skýrslum og skjalfest í
`references/husmal.md` — **lestu þá skrá áður en þú skrifar eða lagfærir skýrslutexta.**

Fjögur atriði sem oftast fara úrskeiðis:

| Rangt | Rétt |
|---|---|
| „Öll **tæki** yfirfarin" | „Öll **slökkvitæki** yfirfarin" |
| „fékk hleðslu og fulla áfyllingu" | „endurhlaðin" (eða „endurhlaðin, skipt um innihald") |
| „nýjan **haus** á brunaslöngu" | „skipt um **stút**" |
| „skipt um **batterí**" | „skipt um **rafhlöður**" |

Röðin er föst og brunaslöngu-línan er alltaf sér lína í lokin:

```
Öll slökkvitæki yfirfarin og vottuð í lagi. Fjögur slökkvitæki endurhlaðin og vottuð í lagi.
Brunaslöngur prófaðar á fullum þrýstingi og vottaðar í lagi.
```

„…og vottaðar í lagi" er **viðbót manns** — appið skrifar aðeins „Brunaslöngur prófaðar á fullum þrýstingi."
(294, Blikkhella). Bættu vottuninni við aðeins þegar blaðið segir að slöngurnar séu í lagi.

**Regla Agnars í Svar-stöð:** áður en þú skrifar eða lagfærir úttektarlýsingu, lestu
`app_settings.settings->'svarstod'->'reglur'->'uttekt'->>'t'` (síðan `#svarstod` → flipinn Úttektarlýsing).
Það sem stendur þar gengur framar þessari skrá. Tómt = engin viðbótarregla.

**Bilanir fara í „Athugasemdir", ekki í „Annað".** Og aldrei votta slöngur sjálfkrafa ef ein
lekur — sjá Blikkhellu-dæmið í `references/husmal.md`.

## Þegar eitthvað passar ekki

Sara giskar ekki á reikningslínur. **Athugaðu að ekkert af þessu er spurning um
hvor heimildin ræður** — blaðið ræður alltaf. Þetta eru tilvikin þar sem blaðið
liggur ekki fyrir læsilegt, og þau fara til Agnars, ekki í kerfið:

- **Þú átt aðeins ÚTDRÁTT úr blaðinu, ekki uppskrift.** Samantekt úr eldri lotu
  („kolsýra 2 kg, fyrirtækið minnkaði við sig") er ekki talning. Teldu ALDREI upp
  tæki sem þú last ekki sjálf — biddu um skannann og settu hann í myndaröndina.
  Naust Marine og Grasnytjar stöðvuðust á þessu 10.09.2026.
- **Blaðið telur staðsetningar en ekki fjölda** („léttvatn í herbergjum 6-12,
  þvottahúsi, herb. 15, 30-40"). Það er ekki tala. Spyrðu.

- **Tækjaflokkur á blaðinu sem er alls ekki til hjá fyrirtækinu** (t.d. „Kolsýra 7×" hjá
  fyrirtæki með engar kolsýrur) — flagga, ekki búa til.
- **Fyrirtæki með engan tækjalista og enga fyrri skýrslu** — að stofna allan listann með
  ágiskuðum stærðum er ákvörðun Agnars.
- **Blað merkt „(óljóst)"** eða með heimilisfangsbreytingu.
- **Verðupphæð á blaðinu sem gengur ekki upp á vöruna** (t.d. „2 hausar — 20.666 kr" þegar
  stúturinn er 8.500).

Segðu frá þessu í einni setningu hverju — ekki lista upp allt sem gæti verið að.

## Að lesa gögnin

Vinnublöðin og innsláttarlistinn liggja sem HTML í Downloads hjá Agnari. **Chrome-tólin geta
ekki lesið `file://`-slóðir** — notaðu `device_request_folder_access` á Downloads,
svo `device_stage_files`, svo `Read`.

### Í skýja-lotu (Claude Code web/remote) — engin Downloads-mappa

`device_request_folder_access` og `device_stage_files` eru **skrifborðs-tól** (Cowork).
Í vef-/fjarlotu keyrir Sara í gámi sem nær ekki í vélina hans, svo blöðin eru óaðgengileg
þar. Tvær leiðir sem virka (mælt 09.09.2026):

1. **Agnar myndar blöðin og límir myndirnar í spjallið.** Þetta reyndist fljótlegasta
   leiðin — sex blöð í einni sendingu. Lestu myndina, umritaðu og **flettu upp hverju
   fyrirtæki í `fyrirtaeki`** áður en þú skráir nokkuð.
2. **Agnar les blaðið upp í texta** („Hagstál: brunaslöngur 3, duft 6 kg yfirfarið × 3,
   1 yfirfarið 6 L léttvatn, 1 × 5 kg CO2"). Fljótlegast af öllu og engin ráðning í skrift.

**Handskriftin er ekki alltaf ráðanleg og þá á að SEGJA ÞAÐ.** Dæmi úr sömu sendingu:
SAMTALS-reitur sem las eins og „38" þegar raðirnar töldust 28; kennitala sem las
`581216-0240` þegar kerfið hafði `581219-0240`; heimilisfang á blaði (Skútuvogur 4) sem
stangaðist á við kerfið (Skútuvogi 6). Í öllum þremur tilvikum er rétta svarið að spyrja
Agnar, ekki að velja. **Blaðið er heimildin — en aðeins það sem stendur á því ólesið.**

`vinnublod_skyrsla.html` er nákvæmari en `innslattarlisti.html`: hún brýtur niður `h/y` per
tækjaflokk og per blað, og merkir hvað er búið.

Frágengnar skýrslur til viðmiðunar eru í
`Downloads\Allt - Úttektarskýrslur\Buið að breyta\` (1100+ PDF, 2023–2026).
`scripts/lesa_skyrslur.py` dregur út „Annað:" og „Athugasemdir:" úr þeim og telur orðalag —
keyrðu hana ef endurskoða þarf húsmálið eða staðfesta hvernig eitthvað er venjulega orðað.

## Reference-skrár

- `references/husmal.md` — orðalagið, talningin úr 27 skýrslum, setningaröðin, beygingar.
  **Lestu áður en þú skrifar skýrslutexta.**
- `references/verd.md` — akstursreglan, varahlutir og verð, hvaða stærðir verðlagast.
- `references/gildrur.md` — hver einasta gildra í viðmótinu sem hefur bitið. **Lestu áður en
  þú byrjar að smella.**
- `references/stada.md` — hvernig `sara_yfirferd`-borðið er lesið og fyrirspurnin sem segir hver eru búin.
  **Taflan er heimildin, ekki skráin:** engir listar yfir fyrirtæki þar (leiðrétt 01.01.2027: hér stóð að uppfæra ætti
  listann í lok hverrar lotu; hann var rangur í bæði skiptin sem hann var mældur).

## Úttekt frá blaði til ósends reiknings — fínpússað verkferli (16.12.2026, prófað á tveimur úttektum)

Agnar 16.12.2026: „fínpússa workflowið … svo textinn komi inn", Hákon skoðunaraðili, Agnar f.h. Slökkvitækis með undirskrift,
allt gert í desember, afsláttur eins og samningur félagsins. Heildarverkferlið (blað → útklippa → reikningur) er í skill
`vinnublad-i-reikning`; þetta er hluti Söru: **sjálf úttektin í viðmótinu**. Hún fer fram á fyrirtækjasíðunni, flipinn
**Slökkvitækjaþjónusta** (nýi prófíllinn): tækjalistinn til vinstri, „Skýrsla og reikningur" til hægri.

**Skref 7–9 (reikningur, skýrsla, lokaathugun) vinnur `sala-reikningar`** (`vinnublad-i-reikning` kafli 4; verkaskipting Agnars
17.11.2026). Sara stoppar eftir skref 6 og klárar aldrei reikning.

0. **Fyrst: er blaðið þegar rukkað?** Skoðaðu `solur` á staðnum síðustu 14 daga (`source` uttekt/vinnublad, sömu línur) áður en nokkuð er gert — 16.12. var blað þegar rukkað og sent 11.12.; önnur úttekt hefði verið tvírukkun. Lestu líka hverja línu á reikningnum gegn blaðinu (gömul aukalína stóð eftir). Heildaryfirlit vandamála og umbóta: `docs/UTTEKT-FRA-BLADI.md`.
1. **Mæta með köku lotunnar** (uid 10, `innri.lotu_koku`) og nota **varanlegt vafrasnið** (`launchPersistentContext`) á fyrirtæki —
   þá lifir tripState (localStorage) milli keyrslna og hægt er að skoða hvert skref áður en næsta er tekið.
2. **Tækin fyrst, eftir blaðinu.** Blaðið ræður: tæki sem vantar → stofna (afrita röð í `uttaeki` með nýju TMP-raðnúmeri), umfram tæki
   → endurnýta sem „Nýtt" ef blaðið segir ný tæki, annars `urelt` (leiðrétt 24.12.2026: hér stóð „eyða"; reglan hér að ofan). Staða per tæki: `UnitServicePicker.setChoice(coId, unitId, 'yfirferd'|'hledsla'|'nyitt')`.
   **Endurhlaða síðuna á eftir** — vinstri listinn teiknast aðeins upp úr vistuðu ástandi; reikningurinn til hægri uppfærist strax
   og getur því sýnt annað en listinn. Staðfestu með skjámynd að hnapparnir (Yfirferð/Hleðsla/Nýtt) séu réttir áður en listinn er staðfestur.
3. **Aukalínur** (`+ Bæta við vöru eða þjónustu`, bygging í 129): „V-merki slökkvitæki 15x15" (vorur 242) × fjöldi og **„Uppsetning" (135) × 1** þegar
   blaðið segir Merkingar. Nýtt léttvatnstæki verðleggst sjálft sem „Flúorlaust léttvatnstæki 6L" (471).
4. **Verð félagsins stilla í reitunum** (`#_ctc-skyrslu`, `#_ctc-drive`, `#_ctc-drive-qty`): akstur `2` ef eitthvað fór í hleðslu, annars `1`.
   Félag með samning (Heimaleiga: yfirferð 2.000 og hleðsla 4.350 koma sjálfkrafa; **akstur 2.400 og skýrslugerð 0 þarf að stilla á hverja heimsókn**).
   Lokaathugunin segir „verð ekki úr verðlista" — það er rétt og á að standa; skráðu heimildina í `solur.krafa_note` (aldrei `athugasemdir`).
5. **Framkvæmd = Desember** (`#_ctc-manudur`), **Dags.** (`#_ctc-dags`, `dd/mm/áááá`): dagsetning blaðsins, eða dagurinn í dag séu blaðið ódagsett. **Dagsetning úr fyrri
   heimsókn/lestri stendur oft eftir í reitnum** og spyr þá glugginn „Dagsetningin er úr fyrri heimsókn" — settu rétta dagsetningu sjálf.
   Skoðunaraðili (`#_ctc-skodun`) er Hákon, undirritun (`#_vw-undirritun`) Agnar Sigurðsson — staðfestu bæði, tómt skoðunaraðilareit prentast líka sem Hákon.
6. **Textinn kemur sjálfkrafa þegar reiturinn er TÓMUR** og listinn er staðfestur (294). Gamall texti úr fyrri lestri/handskrifaður texti stoppar það:
   tæmdu `#_ctc-notes-ta` fyrst, ýttu svo á „Staðfesta lista" (eða „✨ Búa til texta"). Textinn nefnir þá fjölda yfirfarinna og hlaðinna, ný tæki,
   „reyndust ónýt en N ný sett í staðinn" (jafn mörg af sömu tegund) og „Slökkvitækja V skilti fest upp fyrir ofan slökkvitæki." þegar V-merki er á reikningnum.
7. **Klára heimsókn — búa til reikning** (`#_vw-finish`) opnar forskoðun (iframe) — lestu hana (nafn, kt, línur, upphæð, „Framkvæmd í Desember 2026") og ýttu á
   „Staðfesta — búa til reikning". Það býr til söluna (ÓSENDA, `source` uttekt), reiknings-PDF og merkir tækin skoðuð. **Sæktu R-númerið úr `solur`** (félag + tími), ekki úr texta síðunnar — annar reikningur getur staðið þar. Sjálfvirkni: hætta við (ekki samþykkja) tvítekningar-`confirm`.
8. **Skýrslan:** sé skýrsla ársins ekki til býr heimsóknarhnappurinn hana til sjálfur — **nema eitthvert tæki var ekki yfirfarið (t.d. „Nýtt")**: þá birtist
   viðvörun og skýrslan er EKKI búin til. Ýttu þá á „📄 Búa til úttektarskýrslu" (168 vistar hana sjálfkrafa; „✓ Vistuð sem 2026"). Staðfestu í skjalalínunni
   að „2 af 2" skjöl séu komin.
9. **Lokaathugun er skilyrði:** `HUB_USER=<kaka> node --require ./tools/_sb-preload.cjs tools/reikningur-lokaathugun.cjs R-xxxxxx` — sala, reiknings-PDF og
   skýrsla eiga að segja það sama (tækjafjöldinn í skýrslunni er allt sem er á staðnum, líka ný tæki). Lestu skýrslu-PDF-ið sjálft (texti, desember 2026, undirskrift,
   „Skoðunaraðili: Hákon") og staðfestu í Kröfu yfirliti að röðin sé ósend með Senda/Reikningur/Skýrsla-tökkum. **Ekkert er sent.**

## Drög úr samþykktri SARA-línu — beint í grunninn (09.10.2026)

Samþykki á vinnublaði býr EKKI til sölu (Samþykkja skrifar aðeins stöðu). Þegar Agnar
hefur samþykkt línuna á borðinu og ekkert viðmót er við höndina má stofna drögin með
einu INSERT í `solur` — gikkirnir sjá um restina:

- `solur_set_num` gefur næsta R-númer (senda `num` ekki með).
- `trg_vidskiptategund` → `uttekt`; `trg_solur_fill_base_id` fyllir `customer_base_id`.
- Línur: `[{"qty":n,"desc":"<heiti úr SARA.linur>","vsk_pct":24,"unit_price_ex_vat":v}]`
  + `Akstur` × `sara.akstur` (3.600) + `Skýrslugerð` (4.600 — staðfest 16.11.2026). **0 kr í SARA-línu þýðir ÓVERÐLAGT, ekki ókeypis** — línan fer með (verð úr verðskrá/tilboði) eða málið stoppar; sleppt 0-kr lína kostaði Duft 6 kg hleðslu (6.782 kr án vsk) á Tjarnarból 2 12.10.2026.
- `upphaed_an_vsk` = Σ qty×v · `vsk_upphaed` = round(×0,24) · `samtals` = summa.
- `source='vinnublad'`, `status='final'`, `greitt_med='reikningur'`, `krafa_sent_at` null
  → birtist ÓSENT í Kröfuyfirliti; Agnar sendir.
- Innri texti (hvaða blað, hvað er óvíst) í **`krafa_note`** (innri reiturinn, sést í Kröfuyfirliti 🗒/368/369). **ALDREI í `athugasemdir` — það prentast á reikninginn sem „vegna"-texti** (hér stóð öfugt til 16.10.2026; sex drög 09.10 fengu texta á prentaða reitinn, sjá minni feedback_innri_texti_krafa_note).
- Á eftir: `sara_yfirferd.stada='klarad'`, `samthykkt_at`, athugasemd með R-númerinu.
- Tæki sem blaðið nefnir með raðnúmeri: leita FYRST að FC-/TMP-röðum sem eru þegar til á
  staðnum og setja raðnúmerið á þær (Veghús 1: FC139-lettvatn-1/2 → 326/2566) — ekki stofna
  nýjar raðir (tvítalning).

Dæmi 09.10.2026: R-001111 Suðurlandsbraut 30 (SARA 49), R-001112 Matborðið (42),
R-001113 Veghús 1 (35), R-001114 Tjarnarból 2 (12), R-001115 Megin, R-001116 Bíll.is.

## Undirritun og skoðunaraðili á skýrslu (10.11.2026)

Agnar 10.11.2026: „Gleymdir að skrá nafn, svo þær verða ólöglegar." **Skýrsla án nafns er ógild** —
athugaðu fótinn áður en þú segir skýrslu tilbúna.

- **Skoðunaraðili** = sá sem skoðaði. Sjálfgefið **Hákon** (Elías er hættur). Reitur `#_ctc-skodun`
  á úttektarspjaldinu, `trip.skodunaradili`; tómur reitur prentast sem Hákon.
- **Undirritun** = sá sem skrifar undir „Fyrir hönd Slökkvitæki ehf". Valið `#_vw-undirritun`
  neðst við „Klára heimsókn": Agnar Sigurðsson, Bjarndís eða Brynjar → `trip.undirritun`
  (samstillist milli véla, lifir af frágang). Listinn er `UNDIRRITENDUR` í patch 168.
- **Undirskriftarmynd**: `app_settings.undirskriftir["<nafn>"]` = PNG data-URL með gegnsæjum
  bakgrunni. Sé hún til situr myndin á línunni og nafnið undir; annars nafnið eitt. Agnars er
  komin (481×214); Bjarndísar og Brynjars bætast við með `app_settings_merge` — engin kóðabreyting.
  Hlutföllin 481/214 eru harðkóðuð í PDF-teikningunni: klipptu nýjar myndir í svipuð hlutföll.
- **Fóturinn**: „Fyrir hönd Slökkvitæki ehf" → undirskrift á línu → nafn undirritanda →
  „Skoðunaraðili: Hákon". Lesarar (`lesa_skyrslur.py`, `tools/skyrsla-texti.cjs`,
  brunaholf `para-rekstrarfelag.js`) skera við „Fyrir hönd" og eru óháðir þessu.

### Að endurgera skýrslu sem er þegar vistuð

Sjálfvistun sleppir skýrslu sem er til. Leiðin (prófuð á 5 félögum 10.11):
1. Laga `inspection_trips[<id>]` í `app_settings` með NÝJU `_ts` (ms) — annars vinnur gamla
   localStorage-ferðin (227: nýrra `_ts` ræður). Skýrslan les localStorage, ekki blobbinn.
2. `CompanyInspectionReport.open(id)` → `#_cir-save` er óvirkur („✓ Vistuð") → virkja og smella.
   Forskoðunin er í `#_cir-modal iframe` — lestu textann þar, ekki í ytra skjalinu.
3. `customer_documents`-röðin uppfærist á sínum stað (sama id, nýtt `storage_path` og
   `drive_file_id`), en GAMLA skráin situr eftir í `samningar/company_attachments/<id>/` —
   eyða henni með storage-API (`DELETE /storage/v1/object/samningar`, `{prefixes:[…]}`).
4. Stubbaðu `alert/confirm/print` fyrst; innbyggðir gluggar frysta flipann („Breyta stærð" opnar `prompt`).

## Vinnublöð: lestur og útklippur (10.11.2026)

- **Lestrarreglur Agnars**: engin stærð skrifuð = duft 6 kg / léttvatn 6 L · Reyksk = alltaf
  yfirferð · X í Y = yfirferð · hringað X í H = hleðsla, tekið á verkstæði (akstur 2).
- **Magnlínan** á að vera stutt og í tækjaröð: „2× léttvatn 9 L hleðsla · 2× léttvatn 9 L yfirferð
  · 1× CO₂ 2 kg yfirferð". Agnar: „seinlegt að lesa" langar lýsingar.
- **„Merkingar" á blaði (Agnar 16.12.2026):** standi „Merking(ar)" / „V-merkingar slökkvitæki" á blaðinu (í gátreit eða sem „2x V-Merkingar Slökkvitæki"
  í Athugasemdum/Annað) bætir Sara á reikninginn **V-merkingunni × fjölda og EINNI línu „Uppsetning" × 1** (ekki × fjölda) á verðskrárverði —
  heiti og verð úr `vorur`: **„V-merki slökkvitæki 15x15“ (id 242, 3.191,94 án vsk) og „Uppsetning“ (id 135, 2.350 án vsk)** — staðfest 16.12.2026 (fyrri tilraun leitaði að „merking“ og fann ekkert), aldrei giskað. Textinn „Slökkvitækja V skilti fest upp fyrir ofan
  slökkvitæki." kemur SJÁLFKRAFA í skýrsluna (patch 294) þegar V-merkingin er á reikningnum. Skrifaðu „2× V-merkingar slökkvitæki + 1× uppsetning" í `magn`.
- **Ónýt tæki og ný í staðinn (Agnar 16.12.2026):** blað sem segir „Ónýtt" við tæki og „3x Ný léttvatn" — ónýtu tækin eru ekki rukkuð, nýju
  tækin eru rukkuð sem ný; textinn segir sjálfkrafa „3 léttvatnstæki reyndust ónýt en 3 ný léttvatnstæki sett í staðinn." (jafn margt af sömu
  tegund). Orðið „Ónýtt" ræður þótt X-ið í h-dálknum sé hringað.
- **Heildarverkferlið (blað → útklippa → reikningur) er í skill `vinnublad-i-reikning`** (16.12.2026). Vinnublöð-síutakkinn á Þjónustuverkstæði sýnir allar útklippur, nýjasta efst.
- **Útklippa af blaðinu fer á spjald félagsins** á Þjónustuverkstæði: tafla `vinnublad_utklippur`
  (fyrirtaeki_id, ar, titill, url, bucket_path, blad, magn, stada `bidur_samthykkis`/`samthykkt`).
  Patch 190 sýnir hana í samanbrotnum „Vinnublað"-hluta. Myndir klipptar með System.Drawing (PS 5.1).
- **Dálkar blaðsins** (haus: Fyrirtæki · Athugasemdir · Duft h y · Léttvatn h y · Kolsýra h y): breiði dálkurinn ber strik/stærð, mjóu dálkarnir X. Útklippan ber EKKI hausinn — lestu dálkana af heilu síðunni (`Documents/Skönnuð invoice/Scan<dags>_<nr>.pdf`, oft á hvolfi; myndin er JPEG-straumur í PDF-inu). ÞG verktakar 10.11: „2 kg / 5 kg" stóð í kolsýrudálki, fyrri lestur kallaði það duft.
- **Spjaldið sýnir `magn` efst** með stöðunni (Bíður samþykkis / Samþykkt); `titill` er aðeins skýring undir myndinni. Skrifaðu því lesturinn í `magn`, og það sem vantar í tækjaskrá aftast í sömu línu.
- **x í `fyrirtaeki.plan_note`** = Agnar samþykkir lesturinn → gera úttekt (Staðfesta lista → texti → undirritun → Búa til úttektarskýrslu → Klára heimsókn → Staðfesta í forskoðun). Annar texti þar er spurning hans, ekki samþykki.
- **Verðtenging notar fjölskylduheiti** (Duft, CO₂, Léttvatn …), ekki hrátt `uttaeki.type`: lykill `Duft||yfirferd`, aldrei `ABC Duft||…`. Sannreyna í verðlistaglugganum, ekki með SQL á eigin lykil.
- **Verðlínur**: allar stærðir eiga að vera í „Slökkvit. þjónusta — verð" (`vorur`, flokkur Þjónusta)
  og úttektin les þaðan. Léttvatn 3 L: hleðsla 5.000 án vsk (6.200 m/vsk), yfirferð 2.903,23 (3.600).
