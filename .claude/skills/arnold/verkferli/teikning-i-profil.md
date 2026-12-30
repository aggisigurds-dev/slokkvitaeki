# Teikning tilbúin á fyrirtækjaprófílnum

Skrif í `teikning_bord` fylgja kaflanum „Skrifta sem breytir `teikning_bord`" í `teikning-og-turbopaint.md`.

## Verkferli: teikning tilbúin í fyrirtækjaprófílnum (Slökkvitæki-appið)

Agnar vill að teikningin **opnist eins og hún var vistuð** — skorin að húsinu, Skýrari veggir á, útlitið fest — án þess
að greina allt upp á nýtt (04.10.2026). Svona var það gert fyrir Fiskislóð 41, Norðurhellu 17, Álfaborg og Miðgarð:

1. **Finndu aðaluppdrættina** (`finna-teikningar.md`) — eitt blað á hæð. Röð hæða: Kjallari, 1. hæð, 2. hæð …
2. **Teiknaðu blaðið eins og glugginn gerir og veldu skurðinn með augunum.** Reykjavík: `teikn-mynd?url=<infoUrl>` skilar
   JPEG, lengri hlið 6006 px. Hreint PDF (Hafnarfjörður o.fl.): glugginn teiknar það í **6000 px lengri hlið**
   (`kv = 6000 / max(breidd, hæð)` í pt, pdf.js) — notaðu sömu stærð. Skurðurinn (`skurdur {x,y,w,h}` í px þeirrar
   myndar) nær yfir allt húsið **með málsetningum og ásakrossum**, en **ekki** nafnreit, afstöðumynd, lóð, skýringartexta
   eða brunaskýrslutexta. Skerðu og skoðaðu útkomuna áður en þú vistar. Sjálfvirki skurðurinn (383 `finnaHus`) virkar á
   hreinum CAD-blöðum en **gefst upp á skönnunum** — þar velur þú hann.
3. **Vistaðu í `teikning_bord`** (ein röð á fyrirtæki, `company_id`). `haedir[]` = `{ id, nafn, image_url, markers:[],
   veggir:[], pdfVeggir:[], frum:{b,h}, skurdur, sjalf:false, thett:true, syn:{a:true, fest:true} }`.
   `image_url = '/.netlify/functions/teikn-mynd?url=' + encodeURIComponent(infoUrl)`; efsti `image_url` speglar fyrstu
   hæð (grunnurinn fyllir hann sjálfur síðan 24.12.2026). `sjalf:false` = handvalinn skurður (aldrei breytt sjálfvirkt); `syn.fest` = engin endurgreining við opnun.
   Breyttu aldrei `markers` annarra hæða þegar þú lagar eina.
4. **Tækin** eru `{unitId, x, y}` í **frummyndar-px** (hnit heila blaðsins, ekki skurðarins) og hvert tæki er aðeins á
   einni hæð. Skilti: `{kind:'sign', sign, unitId:'s:<tegund>:<id>'}`. Agnar dregur tækin sjálfur; settu ekki inn
   staðsetningar sem þú veist ekki — nema hann biðji um prufu.
5. **Sannreyndu á lifandi síðunni án þess að skrifa** (`prof-an-skrifa.md`): opnast glugginn á hverri hæð,
   er skurðurinn réttur, eru tækin þar sem þjónninn segir, og var ekkert skrifað.

Viðmiðunarbyggingar (04.10.2026):

| Staður | company_id | Hæðir | Blað | Athugasemd |
|---|---|---|---|---|
| Bílabúð Benna, Fiskislóð 41 | 1612 | 1.–2. | Reykjavík, vigur-PDF | 776 vigurveggir; 2. hæð notar sama blað og 1. |
| E Fasteignafélag, Norðurhella 17 | 1626 | 1.–2. | Hafnarfjörður 2016, skönnun | skurður 1. hæð `{1075,600,2800,2150}` á 6000×4075 |
| Álfaborg, Skútuvogur 4 | 661 | 1.–2. | Reykjavík 2022, skönnun 10 MB | 2. hæð er aðeins skrifstofuhlutinn (rest „opið niður") |
| Center Hótel Miðgarður, Laugavegur 120 | 192 | Kj., 1.–5. | Reykjavík 2015/2017, TIF | sami rammi á 1.–5. hæð `{644,300,3796,3580}` |
