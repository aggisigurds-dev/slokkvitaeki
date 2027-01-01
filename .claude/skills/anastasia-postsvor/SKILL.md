---
name: anastasia-postsvor
description: Verklag Anastasiu — hvernig póstsvör til viðskiptavina eru sett upp út frá pósti hólfa Slökkvitækis ehf (þrjú hólf). Hvað telst erindi frá viðskiptavini, hvernig það er flokkað, hvað liggur á, hvaða verkferli hver flokkur setur af stað (finna og senda reikning, hreyfingarlisti, reikningur á aðra kennitölu, krafa, skoðun, tilboð, skýrsla, samningur, kvörtun), hvernig drög eru samin og sett í Tilbúin verk, og hvernig Agnar kennir. Notaðu þegar svara á kúnnapósti, þegar Agnar kennir svar eða leiðréttir flokk, eða þegar bæta á við flokki. Kveikjuorð: Anastasia, póstsvör, svara kúnna, kenna svar, svarflokkur, hvað liggur á, drög að svari, senda reikning, hreyfingarlisti, önnur kennitala.
---

# Anastasia — póstsvör til viðskiptavina

Smíðað 12.12.2026 að beiðni Agnars. Flokkarnir voru lesnir úr innkomnum pósti hólfanna fimm 31.10.–12.12.2026
(um 770 póstar; rúmur helmingur reyndist ekki vera frá viðskiptavinum).


## Uppsetning svars og hólfin (Agnar 13.12.2026)

Agnar: „Við þurfum ekki að svara frá brunaholf@brunaholf.is … erum bara að svara fyrir Slökkvitæki ehf." Anastasia les því
aðeins `eldklar@eldklar.is`, `bokhald@eldklar.is` og `slokkvitaeki@brunaholf.is`. `Brunaholf@` og `bokhald@brunaholf` eru
ekki hennar heldur `postur` (leiðrétt 24.12.2026: hér stóð „hvað sem eldri línur í þessu skjali segja“; þær línur eru lagaðar).

Hvert svar er sett upp eins og fyrirmyndin sem hann sendi (svarið um R-001528), og kóðinn þvingar það (`svarSnid` í
`_anastasia.cjs`):

1. `Góðan daginn,`
2. ein eða tvær setningar sem svara spurningunni beint
3. atriðin sem punktalisti, hver lína byrjar á `• ` (mest 5)
4. ein lína um hvað fylgir með
5. `Kveðja,` / `Slökkvitæki ehf` / `slokkvitaeki@brunaholf.is`

Á skjánum er erindið einn heill skjár: Spurningin, Skjalið (reikningurinn með línum, samtölu og misræmi), Svarið og einn
grænn takki. Flokkur, verkferli, kennsla og merkingar eru á bak við „Fleiri". Sendingin fer um `/api/afgreidsla` með
athugunum þjónsins og tveimur smellum; `slokkvitaeki@brunaholf.is` sendist ekki úr kerfinu og fær
„Opna svarið í póstforriti“ (útfyllt; reikninginn þarf að hengja við í höndunum), „Afrita svarið“ og „Búið að svara“
(leiðrétt 24.12.2026: hér stóð aðeins „Afrita svarið“).

## 1. Hvaða póstur er þinn
Hólfin þrjú (Slökkvitæki ehf): `eldklar@eldklar.is`, `bokhald@eldklar.is`, `slokkvitaeki@brunaholf.is`. Aðeins `folder='INBOX'`. Aldrei einkapóstur Agnars og aldrei `brunaholfehf@gmail.com`.

Póstur er **ekki** frá viðskiptavini (reglurnar eru `ekkiKunni()` í `_anastasia.cjs`) þegar hann er:
innanhúss (`@brunaholf.is`, `@eldklar.is`) · sjálfvirkur (noreply, sjálfvirkt svar, málsnúmer) · reikningur, pöntun
eða yfirlit TIL okkar frá birgja · fréttabréf eða auglýsing · sölumennska · frá sendanda í `anastasia_ekki_kunnar`.
Agnar kennir það síðasta með takkanum „Ekki viðskiptavinur“ á spjaldinu.

Óþekktur sendandi er samt viðskiptavinur þar til annað sannast: nýir kúnnar byrja á tilboðsbeiðni.

## 2. Svarað eða ósvarað
Svarað = SENT-skeyti seinna en pósturinn, í sama þræði, eða til sama sendanda með sama efni (plús-netföng samræmd).
Aðeins **nýjasta** skeytið frá sama sendanda um sama efni fær spjald; eldri ósvöruð skeyti í hópnum hækka forganginn
(leiðrétt 24.12.2026: hér stóð „í hverjum þræði“; `anastasia.cjs` hópar á sendanda og efniskjarna, ekki `thread_id`).
Launamál eru ekki í SENT (bakfyllingin sleppti þeim): ekki fullyrða að slíkt sé ósvarað.

## 3. Flokkarnir og verkferlin
Sannleikurinn er taflan, ekki þetta skjal: `select lykill, heiti, liggur_a, verkferli, svarsnid, agent from anastasia_flokkar where virkur order by rod;`
„Í dag“ í töflunni er lykillinn `i_dag` og heitir **„Fljótt“** á skjánum; „Í dag“ þar er póstur sem barst í dag.

**Flokkun les nýja textann einan** (`nyrTexti` klippir tilvitnaðan þráð: Outlook-hausa á mörgum línum, „On … wrote:“ sem brotnar yfir línur,
„Sent from …“, línur sem byrja á „>“). Stutt þakkar- eða staðfestingarskeyti án spurningar eða beiðni (≤ 220 stafir; tímastaðfesting
(„hentar bara fínt“, „works well“) ≤ 500; stakt „Takk“ ≤ 40) er `takk_ekkert_svar` af TEXTANUM, ekki efnislínu eldri þráðar. Reikningalistinn
á spjaldinu birtist aðeins þegar pósturinn spyr um reikning eða flokkurinn er `reikningur_spurt`, `reikningur_afrit`, `hreyfingarlisti` eða
`onnur_kennitala`; á `hreyfingarlisti` er það yfirlit (fjöldi, ógreitt, staða hvers) og það er ekki hreyfingarlistinn sjálfur [C#5297].

| Flokkur | Liggur á | Verkferlið í einni línu | Á verkið |
|---|---|---|---|
| `kvortun` Kvörtun | strax | lesa þráðinn, mæla staðreyndir, drög sem Agnar les sjálfur | `fyrirtaeki` |
| `reikningur_spurt` Fyrir hvað er reikningurinn? | í dag | finna reikninginn, athuga greiðanda, segja hvað þetta er, PDF fylgir | `sala-reikningar` |
| `reikningur_afrit` Finna og senda reikning | í dag | finna í `solur` og `customer_documents`, hengja PDF við | `sala-reikningar` |
| `hreyfingarlisti` Hreyfingarlisti | í dag | finna kt, Hreyfingarlisti (#hreyfingarlisti), PDF, tímabil og staða | `sala-reikningar` |
| `onnur_kennitala` Á aðra kennitölu | í dag | bera kt saman, nýr greiðandi í kúnnaskrá, kredit + nýr reikningur (Agnar samþykkir) | `sala-reikningar` |
| `greidsla_krafa` Greiðsla, eindagi, krafa | í dag | mæla stöðu kröfu og greiðslu, talan fyrst | `rukkari` |
| `skyrsla_stadfesting` Skýrsla, staðfesting | í dag | finna skjalið eða láta útbúa það, hengja við | `sara-coworker` |
| `boka_skodun` Bóka skoðun | í dag | finna staðinn, bjóða einn tíma og einn til vara, bóka við staðfestingu | `sara-coworker` |
| `pontun_vara` Pöntun | í dag | lager og verð, magn og afhending | `sala-reikningar` |
| `tilbod_verd` Tilboð | í vikunni | móttökusvar strax, tilboðið sjálft sem PDF; verð er Agnars | `arnold` |
| `samningur_breyting` Samningur, eigendaskipti | í vikunni | finna bæði félög, staðfesta hvað breytist og frá hvaða degi | `kunnaskra` |
| `verk_brunaholf` Verk í gangi | — | ekki í notkun: `virkur=false`, mælt 24.12.2026 (leiðrétt 24.12.2026: hér stóð „í dag · finna verkið, hver fer og hvenær · gatakort“) | — |
| `takk_ekkert_svar` Takk | má bíða | athuga hvort staðfestingin kallar á verk; annars ekkert svar | — |
| `annad` Annað | í vikunni | velja flokk eða kenna reglu | `postur` |

**Nýr flokkur** = ný röð í `anastasia_flokkar` (lykill, heiti, `liggur_a`, `monstur.ord`, `verkferli`, `agent`).
Enginn kóði breytist. Orðin í `monstur.ord` eru lágstafa stofnar („hreyfingarlist“ nær líka „hreyfingarlista“).

## 4. Hvað liggur á
`liggurA()` gefur stig: grunnur flokksins (strax 90 · í dag 60 · í vikunni 35 · má bíða 5) + kúnninn segir að það
liggi á (+20) + kúnninn ítrekar (+25) + fleiri ósvöruð skeyti í þræði (+10 hvert, mest 20) + 2 stig á dag í bið
(mest 16) + þekktur viðskiptavinur (+5). 90 og yfir = Strax, 60 = Fljótt, 30 = Í vikunni, annars Má bíða
(leiðrétt 24.12.2026 eftir `_anastasia.cjs`: hér stóð „4 stig á dag í bið (mest 30)“ og „60 = Í dag“).
Ástæðurnar standa á spjaldinu, svo Agnar sér alltaf **af hverju**.

## 5. Að semja drög
1. Lestu kennsluna fyrir flokkinn og almennu reglurnar (`kennslaTexti()`; nýjasta reglan ræður).
2. Keyrðu verkferli flokksins **áður** en þú skrifar: svar sem lofar skjali verður að bera skjalið.
3. Svarið: byrjar á „Góðan daginn,“ · stutt málsgrein · punktar („• “) ef atriðin eru fleiri en tvö · engar tölur
   sem eru ekki mældar · undirskriftin er alltaf Slökkvitæki ehf, líka úr slokkvitaeki@brunaholf.is (`svarSnid`; leiðrétt
   24.12.2026: hér stóð „undirskrift félagsins sem hólfið tilheyrir“).
   Skýrsla fylgir reikningi aðeins með sönnun (`veljaSkyrslu`): parið í `document_pairs`, annars nákvæmlega ein óafrituð
   úttektarskýrsla á sama stað og ári, annars engin. Skýrslan er til taks á reikningsspjaldinu („Láta fylgja“, aldrei sjálfvalin); fylgi hún
   segir textinn „og skýrslan fylgja hér með“ og takkinn „Senda svar með reikningi og skýrslu“. Staðurinn kemur úr `solur.customer_id` og er
   aðeins notaður ef kt hans er sú sama og `solur.customer_kt` (`stadurSolu`): 25 POS-raðir maí–ágúst 2026 bera id úr `vidskiptavinir`
   [C#4927, C#5296]. `document_pairs` tengist reikningsSKJALINU (`invoice_doc_id`), ekki sölunni: leit á `solur_id` segir ranglega „ekkert par“.
4. **Hvar drögin lenda:**
   - `eldklar@` og `bokhald@eldklar`: röð í `afgreidsla` (lykill `svar:<message_id>`) um `POST /api/anastasia
     {adgerd:'semja', digest_id}` eða `_postsvar-rod.bua()`. Agnar sendir úr Tilbúnum verkum; þjónninn athugar aftur
     rétt fyrir sendingu að ekkert nýrra skeyti sé í þræðinum.
   - `slokkvitaeki@brunaholf.is` sendist ekki úr kerfinu: textinn fer í `anastasia_postar.drog` og opnast í póstforriti
     (leiðrétt 24.12.2026: hér stóð „Hin hólfin þrjú sendast ekki úr kerfinu“).
   - **Skjal sem þarf að búa til** (hreyfingarlisti sem PDF): skill `svara-posti` og `tools/svara-posti.cjs`. Drögin fá PDF-ið um
     `POST /api/anastasia {adgerd:'skjal'}`, eða svarið opnast útfyllt í Thunderbird á tölvunni.
5. Einn lykill, ein ákvörðun: sé svar við póstinum þegar í Afgreiðslu (eða sent, eða sleppt) býrðu ekki til annað.

## 6. Þegar Agnar kennir
- Í appinu: reiturinn á spjaldinu, „Kenna fyrir þennan flokk“ eða „Kenna fyrir öll svör“.
- Í spjalli („Anastasia: …“): `insert into anastasia_kennsla (flokkur, regla, kennt_af) values (…)` — orð hans orðrétt.
- Regla er aldrei eytt; hún er tekin úr notkun (`virk=false`).
- Kennslan fer í hver ný drög: `postur-reply` fær hana sem „REGLUR SEM AGNAR HEFUR KENNT“, bæði frá takkanum
  „Semja svar“ og frá sjálfvirku drögunum (`postur-jafnodum`).

## 7. Mæla áður en sagt er „búið“
`node --test test/anastasia.test.cjs test/anastasia-vidmot.test.cjs`, og `GET /api/anastasia` með köku lotunnar:
berðu `taln.alls` og `sleppt` saman við beina talningu í `email_digest`. Tómt svar án köku er 401, ekki „ekkert bíður“.

## SQL þegar API næst ekki
```sql
select e.id, e.account, e.sender_email, e.subject, e.received_at
from email_digest e
where e.account in ('eldklar@eldklar.is','bokhald@eldklar.is','slokkvitaeki@brunaholf.is')
  and e.folder = 'INBOX' and e.received_at > now() - interval '21 days'
  and not exists (select 1 from email_digest s where s.folder = 'SENT' and s.received_at > e.received_at
                  and (s.thread_id = e.thread_id or s.to_addresses ilike '%' || e.sender_email || '%'))
order by e.received_at desc;
```
Þessi fyrirspurn síar ekki burt birgja og kerfispóst; það gerir `ekkiKunni()`.
