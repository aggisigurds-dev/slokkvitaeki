# Dagbók — hvað er gert í kerfinu (18.12.2026)

Agnar 18.12.2026: „Dayly registry … til að sjá villur og ókláruð verk sem við gleymum … síðan bara fullt af síum við öll atriðin, og get valið að hafa kveikt á nokkrum … mátt hafa þetta alveg nokkuð þétt."

**Síða:** `#dagbok` (`js/patches/581-dagbok.js`) — hnappurinn „Dagbók" í Stjórnstöð (553) og `App.switchView('dagbok')`. **Aðeins Admin** (RLS og `STJORNANDA_SIDUR` í 261).

## Gögn
| Hvað | Hvar |
|---|---|
| Taflan | `dagbok` — append-only. Enginn UPDATE/DELETE; INSERT aðeins um `dagbok_skra` / `dagbok_skra_fall` (security definer, aðeins service_role) |
| Hver gerði það | JWT `sub = 'hub:<id>'` → `hub_adgangar.nafn`. Netlify-föll sem skrifa með þjónustulykli kalla `_dagbok.merkja(tafla, röð, event)` á undan (payday-push gerir það: krafa, bókhald, afturköllun) → `dagbok_hver_setja` geymir nafnið 3 mín fyrir EINA röð; `dagbok_skra` les það. Án merkis (cron, sync) stendur „Kerfi" |
| Rofi | `app_kv` `dagbok_stilling`.virkt = false |
| Þröskuldar ókláraðra | `app_kv` `dagbok_throskuldar` |
| Ókláruð | `dagbok_oklarad()` (Admin/service_role; annars tómt) |

## Hvað er skráð (kveikjur `zz_dagbok`, AFTER, lesa eingöngu, gleypa villur)
`solur` (reikningur · kredit · staða · krafa send (aðeins þegar `krafa_sent_at` verður til — `krafa_sendir_at` er frátektarlás, ekki sending) · krafa afturkölluð · greitt · sent í bókhald · falið/eytt) · `verkbeidnir` (tæki tekið inn · tilbúið · afhent · eytt) ·
`uttaeki` (vörsluskipti; INSERT ekki — tækjaskráin er flutt inn í lotum) · `thjonustubeidni` (staða: Í vinnslu/Tilbúið/Lokað) ·
`fyrirtaeki` (kennitala · inn/út úr þjónustu · afsláttur · fjarlægt) · `tilbod` · `dagskra` · `vorur` (verð, lager) · `birgdir` · `vorur_hreyfingar` ·
`sms_saga`.

**Sendur póstur og svör (18.12.2026, beiðni 8)** — föll kalla á `_dagbok.cjs` (efnislína: hver, til hvers, efni, fjöldi viðhengja; aldrei meginmál):
- `postur-senda.cjs` (Þjónustuborðs-appið, Tölvupóstar) — svar við pósti (`inReplyTo`) fer í flokkinn **Svar til kúnna** (`svar`/`post_svar`), annar póstur í **Sent úr kerfi** (`sent_ut`/`post_sendur`); hafnað eða óvíst helst í `sent_ut` sem villa.
- `afgreidsla.cjs` (Afgreiðsla, „Senda" á tölvupóstverki) — sama regla, nafn úr innskráningu; krafa úr sama spjaldi skráist af kveikjunni á `solur`.
- `gatt-admin.cjs` — `svara-post` (svar með pósti, flokkur `svar`), `svara-mal` og `reply-msg` (svör í gáttinni, `svar_gatt` / `svar_gatt_skilabod`); aðgangspóstur gáttar fer um `_postur-ut.cjs` með nafni starfsmanns.
- `_postur-ut.cjs` (30.12.2026) — póstur sem þjónninn sendir sjálfur um Gmail (brunaholf `/api/gmail-send`, úr eldklar@eldklar.is): aðgangspóstur gáttar (`gatt-admin.cjs`), vikuleg samantekt (`gatt-vikupostur.cjs`) og rukkunareftirlitið (`payday-sync-cron.cjs`). Flokkur `sent_ut`, `tafla` = `postur-ut`, aðgerð `post_sendur` / `post_hafnad` / `post_ovist`; lýsingin endar á „(Gmail)“. Efnislínan er skráð, meginmálið aldrei. Áður fóru þessar þrjár sendingar um `email-send` (Resend).
- `email-send.js` (Resend: reikningar, skýrslur, gáttarpóstur úr vafranum) — nafn úr innskráningu. Innri sendingar frá þjóni (gáttin, vikupóstur, sjálfvirkar viðvaranir) bera innri tóka; nafn berst aðeins í `x-dagbok-nafn` og er AÐEINS virt með gildum innri tóka (`_starfshlid.dagbokNafn`), annars er hausinn hunsaður. Án nafns stendur „Kerfi".

**Saga (18.12.2026):** fyrsta útgáfa `dagbok_skra_fall` skráði ALDREI neitt úr föllunum — `er_lota` er NOT NULL og `(null = 10)` er null, svo hvert insert kastaði og undantekningin var gleypt (`sql/2026-12-18_dagbok_5_fall_er_lota.sql`). Lagað sama dag; póstur sem fór áður en lagfæringin kom (þ.m.t. sá sem `postur-senda` sendi fyrr um daginn) er EKKI í Dagbókinni. Einingaprófin herma rpc-ið og sáu þetta ekki — sjáist engin lifandi röð með `heimild = 'fall'` eftir raunverulega sendingu er skráningin biluð aftur.

**Ekki skráð enn:** skjöl vistuð í Drive, sameining félaga, skýrsla opnuð, vikupóstur gáttar sendur með „Senda núna" (stendur sem „Kerfi"), póstur sem berst beint úr Gmail/Thunderbird (sendur utan kerfisins). Bætist við sem kveikja eða `_dagbok.cjs`-kall.

## Síur (fjölval)
Innan síu = EÐA, milli sía = OG. Flokkur · Starfsmaður · Tafla · Tímabil (Í dag/Í gær/7/30/90 dagar/frá–til) · Texti · Upphæð frá–til · Aðeins villur ·
Fela Claude-lotuna · Fela Kerfi. Teljari hverrar síu telur með ÖLLUM hinum síunum en ekki sinni eigin. Valið geymist á þjóni (`Vidmot` `dagbok.sia`).
Próf: `node --test test/dagbok-sia.test.cjs`.

## Ókláruð verk (mælt 18.12.2026)
Verkstæði ekki afhent (27) · reikningur án kröfu/greiðslu (16) · dagskrá í fortíð (8) · tilboð án svars (4) · mál í vinnslu án lokunar (0).
**30.12.2026:** reglan „reikningur án kröfu/greiðslu“ taldi kreditfærðar sölur með (19 í stað 3). Kreditreikningurinn vísar á söluna (`credit_of`/`kredit_a`); salan sjálf ber ekkert merki. Lagað í `sql/2026-12-30_dagbok_15_kreditfaerdir.sql`.
**ÓMÆLT:** „skýrsla opnuð en enginn reikningur" — á eftir að fá atburð fyrir opnun skýrslu.

## Viðmótið frá 30.12.2026 (581g–581k)
**Útlit: Brunastál C, listasíðumynstrið (sama og Hreyfingarlisti 167).** Málmhaus með hnoðum (titill + tímabilsrofi), stálplata undir „Ókláruð“,
hvít listaskel með eigin málmhaus sem ber leit og síuhnappana þrjá (Hvað · Hver · Meira). Díóður í stað emoji (`FLOKKAR[k] = { t, l }`,
l = g/gu/r/''), stroke-SVG í stað örvatákna. Engir bláir takkar. `#view-dagbok` er á undanþágulista kontrast-skannans (313, `SKIP_CLOSEST`):
síðan ber eigin kontrast, og nýr litur þar er á ábyrgð 581.

- **Þröngt/breitt ræðst af gámnum**, ekki glugganum: `#_dagbok581-root` er `container-type:inline-size`, breitt útlit við ≥ 860 px
  (`@container dg`). Sími Agnars er 980 px í skjáborðsham og fær því breiða útlitið með 44 px snertimörkum (`@media(pointer:coarse)`).
- **Appham blæs upp takka og reiti með !important.** Hver takka- og reitaregla í 581 ber fjögur gervi-auðkenni (`B` í `css()`) og
  `!important` á stærðum. Ný regla án þeirra tapar fyrir apphamnum.
- **Klasaheiti:** allt byrjar á `dg-`. `dg-undir` er undirröð í runu; undirlína haussins heitir `dg-undirl` (þær deildu heiti í 581j
  og undirraðirnar erfðu hausstílinn).
- **Síur í slóðinni:** `#dagbok/flokkur:krafa,greidsla/hver:<nafn>/hvadan:…/oklarad:…/dagar:30` (eða `fra:…/til:…`) `/leit:…/upph:a-b/villur/an-claude/an-sjalfvirkt`.
  Aldrei „=“: 218 les það sem annars konar tengil og 154 dregur notandann á síðustu síðu við endurhleðslu. `Dagbok.slod(sia)` og
  `Dagbok.lesaSlod(hash)` eru prófuð. Tengill með síum ræður yfir vistaða valinu (og verður þá vistaða valið). Ræsing reynir aftur
  þrisvar meðan notandinn hefur ekkert snert, því undirslóðin er ekki á vegum 218.
- **Valið er sameiginlegt:** `Vidmot` `dagbok.sia` er eitt gildi fyrir allar vélar og alla notendur. Próf á lifandi síðu breytir því
  sem Agnar sér næst: skila því eins og það var.
- **Ókláruð er virkur listi:** síðan les `dagbok_oklarad_virkt()`; „Taka af lista“ skrifar í `dagbok_oklarad_afgreitt` um
  `dagbok_oklarad_afgreida(regla, tafla, rod_id, astaeda)` og „Setja aftur“ um `dagbok_oklarad_setja_aftur(id)`. Hvort tveggja skráist
  í dagbókina. Tímamörk reglnanna koma úr `dagbok_throskuldar()` (Admin; `app_kv` er ekki læsileg úr vafra).
- **„Opna“ á ókláruðu atriði skrifar ekkert:** reikningur → `OpnaSolu.opna`, verkstæði → Afgreiðsla + `Counter.select`, mál →
  `Bord368.opnaMal`, tilboð → sækir röðina og kallar `Tilbod.openQuote`, dagskrá → `view-field` og `#field-schedule`.
  Tilboðsglugginn spyr „henda því sem þú slóst inn?“ við „Hætta við“ þótt ekkert hafi verið slegið inn (eldri hegðun í 27).
- **Villur:** flís á stálplötunni telur færslur tímabilsins sem enduðu í villu (prófanir ekki taldar) og kveikir á „Aðeins villur“.
- **Lyklaborð:** listinn er eitt Tab-stopp (roving tabindex); örvar, Home og End færa á milli raða, Enter opnar runu eða félag.
- **Línutextinn (`stytta`) er aðeins birting.** Gögnin í `dagbok.lysing` eru óbreytt; leit finnur bæði hráa textann og þann sýnda.
- **Mælt á lifandi síðu 30.12.2026 (375 × 812):** fyrsta færsla í 427 px (var 622), 6 heilar færslur á fyrsta skjá, 23 af 150 klipptar
  (voru 138), 18 Tab-stopp (voru um 150), engin snertimörk undir 44 px, ekkert lárétt skrun.

## Bakfylling
Síðustu 30 dagar úr solur/verkbeidnir/tilbod/kt_breyting_log, merkt `heimild = 'bakfyllt'`. Afturkalla: `delete from dagbok where heimild = 'bakfyllt'`.

## Skrár
`sql/2026-12-18_dagbok.sql` · `…_dagbok_2.sql` · `…_dagbok_3_oklarad.sql` · `…_dagbok_4_nafn_og_tvitekning.sql` · `…_dagbok_13_oklarad_afgreitt.sql` (30.12.) · `…_dagbok_14_throskuldar.sql` (30.12.) · `js/patches/581-dagbok.js` · `netlify/functions/_dagbok.cjs` · `test/dagbok-sia.test.cjs` · `test/dagbok-merkja.test.cjs` · `test/postur-tvisending.test.cjs` (Dagbókar-prófið)
