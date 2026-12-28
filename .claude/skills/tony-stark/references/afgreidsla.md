# Afgreiðslan — tilbúin verk sem Agnar ýtir á

## Hvar

`/afgreidsla.html` · fall `netlify/functions/afgreidsla.cjs` · tafla `afgreidsla`.

## Hugmyndin

Agnar: *„forunnið það sem þú getur … svo ég geti í raun bara ýtt á staðfesta eða senda."*

Tony (eða sérfræðingur) setur inn **tilbúin** verk. Agnar ýtir á takka og aðgerðin
gerist strax — engin millistig.

## Tegundir verka

| Tegund | Hvað gerist við takkaýtingu |
|---|---|
| `tolvupostur` | Svar í þræði frá eldklar@/bokhald@ |
| `krafa` | Sala í Payday |
| `simtal` | Handrit + númer |
| `verk` | Fer á Verkefnalistann |
| `sameina` | Biðja vélina um að sameina og birta grein úr Verkefnavaktinni; prófin keyra aftur á undan (bætt við 24.12.2026, vantaði í töfluna) |

## Reitir í hverju verki

| Reitur | Lýsing |
|---|---|
| `takki` | Nákvæmlega hvað gerist — aldrei bara „Samþykkja" |
| `hvad_gerist` | Hvað Agnar sér gerast á skjánum |
| `af_hverju` | Staðreyndir MEÐ heimild (töflu, línu, dagsetningu) |
| `lykill` | Einkvæmur: `svar:<message_id>`, `krafa:<sale_id>` o.s.frv. |
| `virdi_kr` | Upphæð ef á við |

## Hver liður ber dyr (Agnar 18.11.2026)

Afgreiðslan er gátt, ekki vinnuborð: Agnar á að geta gert allt beint af spjaldinu án þess að leita í hliðarstikunni.
Liður án auðkenna er fyrir honum upplýsingagluggi [C#2769].

- Settu auðkennin Í liðinn: R-númer eða „mál #N“ í titil, og `gogn.mal_id`, `gogn.fyrirtaeki_id`, `gogn.simi` þegar þau eru til.
  Þjónninn (`netlify/functions/_afgreidsla-dyr.cjs`) býr takkana til úr auðkennum sem STANDA í liðnum og FINNAST í grunni;
  hann giskar aldrei á nafn [C#2769]
- **Bókanir** eru sér hamur: bókunarpóstar og bókunarsímtöl fá `gogn.flokkur = 'bokun'` og birtast þá aðeins í flokknum
  „Bókanir“ (`/afgreidsla.html?f=bokun`), ekki í „Allt“. Ekkert heimilisfang í textann nema sannreynt sé að tækin séu þar [C#2775]
- **Sending sem bíður Agnars** (skýrsla eða reikningur til kúnna) er EITT spjald með PDF í `gogn.vidhengi`
  (`[{url, filename, contentType}]`), forgangur 1. Ekki mál á borðinu með „EKKI SENDA fyrr en …“ og ófylltum eyðum [C#3046]
- **Verk og símtöl endurmælast** við hverja opnun (`_afgreidsla-ferskleiki.cjs`) og verða `urelt` þegar drögin eru farin í Payday
  eða reikningurinn greiddur. Það grípur aðeins verk sem nefna auðkennið: skrifaðu „Drög #N“ og „R-xxx (upphæð kr.)“ í titil
  eða lýsingu þegar verk er stofnað [C#3044]

(Bætt við 03.12.2026 við samstillingu við Charlize.)

## Athuganir

Keyra við birtingu OG aftur rétt fyrir framkvæmd:
- Nýjasta skeytið í þræðinum (nýrra svar gæti breytt forsendum)
- Eyður `[…]` í svartextanum (ófullklárað)
- Viðtakandi er réttur (netfang, kt)
- Krafan ósend (ekki tvísenda)

## Hvað fer EKKI inn

- Ekki 100 % rétt → fer ekki inn
- Ágreiningsmál (t.d. Center Hotels á bið)
- Krafa sem vantar skýrslu eða netfang
- Ákvörðun sem Agnar tók (stöður framkvaemt / sleppt / ekki_thess_virdi í `afgreidsla`)
  — aldrei lagt til aftur nema ný staðreynd komi fram

## Skilin við aðra agenta

| Agent | Hvað hann dæmir |
|---|---|
| `kerfisrynir` (Hawking) | Þolir kerfið breytinguna? |
| `kodafraedingur` (Lisbeth) | Er aðferðin rétt? |
| `utlitsserfraedingur` (Miranda) | Er útlitið gott? |
| `joker` | Hannar |
| **Tony** | Er verið að gera RÉTTA hlutinn yfirhöfuð? |

## Þröskuldar

- Engin leiðrétting undir 10.000 kr fer fyrir Agnar.
- Hvort málið kemst á listann ræðst af áhrifum á tekjur/hagnað á móti fyrirhöfn.
