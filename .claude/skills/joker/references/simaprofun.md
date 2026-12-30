# Símaprófun — gildrur, hamir og síðustærð

> Hluti af þekkingu agentsins `joker` (heimaskrá: `.claude/agents/joker.md`). Fært hingað ORÐRÉTT 29.12.2026 svo kjarninn
> hlaðist ekki allur í hvert kall. **Lestu þessa skrá áður en þú mælir eða endurskapar símaútlit.** Nýr lærdómur um þetta efni fer HINGAÐ, dagsettur.

## Gildrur við símaprófun — lærdómur 28.08.2026

Fjórar staðreyndir sem kostuðu heila lotu. Lestu áður en þú reynir að
endurskapa símaútlit.

### 1. Að minnka gluggann gerir EKKERT

`data-viewmode` á `<html>` ræður útlitinu, ekki breidd gluggans. Það er
NOTANDA-STILLING, ekki media query. Sjá `slokkvitaeki-layout` kafla 1.

Þess vegna: `resize_window` að 390px sýnir áfram skjáborðsútlit. Ég mældi
dálkabreiddir aftur og aftur á „síma" sem var í raun `desktop`-ham og fékk
tölur sem áttu ekkert skylt við það sem Agnar sá.

Rétt leið, í forgangsröð:

1. **📱 device-ramminn í Stílstjóra-toolbar** — sami viewport og alvöru
   síminn. Þetta er leiðin sem á að nota (stóð þegar neðar í þessari skrá).
2. Ef þú keyrir samt í console: `document.documentElement.dataset.viewmode = 'mobile'`
   — EN hún endurstillist. Valið býr í Vidmot (472, per
   tækjaflokk) og 166 skrifar það aftur á `<html>` við næstu endurteikningu (leiðrétt 24.12.2026: hér stóð „les úr localStorage"). Staðfest: sett á
   `mobile`, mæld aftur 5 sek síðar → komin í `desktop`.
3. Í uppsettum app-ham er hún ÞVINGUÐ í `mobile`, óháð skjástærð og stillingu.

### 2. ~~Vafra-glugginn kemst ekki niður fyrir ~657px~~ — ÚRELT 29.08

**Þetta á ekki lengur við.** Browser-pane-tólin (`mcp__Claude_Browser__*`) setja
raunverulega útsýnisstærð: `resize_window {width:430,height:860}` skilaði
`innerWidth: 430` nákvæmlega, mælt 29.08. Gamla 657px-gólfið var takmörkun í
eldra vafratóli, ekki lögmál.

Þú getur því mælt á alvöru símabreidd beint. Aðalprófið er 980×1940 (`/pwa/` á síma Agnars, sjá „Aðaltæki" ofar), svo 412×915 og 390×844
(leiðrétt 24.12.2026: hér stóð „430×860 (S26)").

### 3. ~~`preview_start` gefur ENGAN vef~~ — ÚRELT 29.08

**Þetta á ekki lengur við.** `.claude/launch.json` er git-hunsuð og því misjöfn eftir tölvu og vinnutré. Mælt 24.12.2026 í
`C:\projects\slokkvitaeki`: `static` (3456) og `static-cors` (3457), bæði `npx serve`. Lestu skrána fyrst og notaðu
heitið sem þar er; í nýju vinnutré vantar hana alveg.

```
preview_start { name: "static" }   → http://localhost:3456
```
(leiðrétt 24.12.2026: hér stóð „`slokkvitaeki-dev` keyrir nú `npx serve -l 5599 .`")

Þú getur því prófað patch STAÐBUNDIÐ áður en þú ýtir. Gerðu það —
**Leiðrétt 03.12.2026:** ýting birtir EKKERT; síðan fer aðeins í loftið með `[deploy]` í haus-commit (eða
morgunkeyrslunni), svo prófaðu staðbundið og birtu einu sinni í lok verks (hér stóð: „ýting fer
sjálfkrafa í framleiðslu innan 15 mínútna (sjá auto-sync)").

### 4. Dálkastýring er til á TVEIMUR stöðum

- **📐 Dálkastjóri** (patch 326, nýtt 28.8): heilskjás-listi, 46px snertifletir,
  👁 fela/sýna + − px + á hverjum dálki. Hnappur í borðanum við hliðina á 🎨.
- **Stilla útlit > Taflan > „ítarlegt ▾"** (patch 323): sami listi, en þremur
  smellum djúpt og með ~28px hnöppum. Agnar fann hann aldrei — orðið „ítarlegt"
  segir ekkert um dálka.

Bæði skrifa í sama `TableLook`. 319 gefur út CSS með tvítekið auðkenni +
`!important`, sem er það EINA sem vinnur á símareglunum í 314. Ekki skrifa nýtt
CSS fyrir dálkabreiddir — notaðu `TableLook`.

### Reglan sem af þessu leiðir

**Mæling í röngum ham er verri en engin mæling** — hún lítur út eins og
staðreynd. Staðfestu ALLTAF `document.documentElement.dataset.viewmode` í sömu
andrá og þú mælir, og hafðu gildið með í niðurstöðunni.

## Síðustærð, breið síða og krómzoom (lærdómur 04.10.–24.11.2026)

- **04.10.2026** — 04.10.2026 SÍÐUSTÆRÐ (333): hver síða/gluggi á sína stærð í síma, vistaða á þjóninn (AppSettings simi_sidustaerd {simi,tolva}). Talan = hlutfall af raunstærð (100 % = venjulegt app); virkt zoom = króm (353, ≈2,38 á S26 í Tölvusíðu-ham) × talan. Óstillt síða heldur gömlu stærðinni; BYRJUN-tafla í 333 gefur byrjun (company/teikningar 0,7, kostnadur 0,75 o.fl.). Gluggar (.modal) fá lykil m:<id> + ramma milli app-hauss og botnstiku. Fljótandi #_app-zoom er farinn — litaspjaldið í app-hausnum opnar #_sz-pnl. Á tölvu: S26-snið í 320 (980×1900, ?simikrom=2.38). GILDRA: @media (max-width:760px) kviknar ALDREI á S26 (síðan segist 980 px) — notið gámafyrirspurn (container-type:inline-size) fyrir þröngt útlit, sbr. 419 Kostnaður. GILDRA 2: appham-reglur blása select/input upp í 16–18 px/52 px (261 + simi-compact-layer) — tvöfalt auðkenni þarf til að hemja það í töflum. (js/patches/333-app-page-zoom.js, js/patches/353-simi-krom-zoom.js, js/patches/320-device-frame.js, js/patches/419-kostnadur.js, js/patches/402-brunastal-fyrirtaekjasida.js)
- **05.10.2026** — SÍMAR FÁ BREIÐA SÍÐU (index.html `<head>`): snertisími í app-ham (styttri hlið ≤ 700, innerWidth < 901, ekki bílstjóri) fær `viewport width=980, user-scalable=yes` og `window.__HUB_VP` — sama 980 px útlit og Chrome „Tölvusíða" á S26 Agnars, svo 385/418 skinnin (≥ 901) svari og gráa fallback-útgáfan (≤ 900 → spjöld) sjáist aldrei („vil ekki gráu útgáfuna"). Guards 166/261/331/333/336/410 lesa `__HUB_VP`; kill switch `?breidd=mjo` / `?breidd=breid` (localStorage `simi_breidd`). Mælt í sex umhverfum (`E:\pascal-profun\breidd-prof.cjs`): Playwright-símar gefa `maxTouchPoints = 1` — snertigreining VERÐUR að nota `(pointer: coarse)` eins og 353 `touchPrimary`. SÍÐUSTÆRÐ (333) framhald: pinch-out er nú TÍMABUNDIÐ (`lifandi`, flaga „40 % · ✕ til baka") og vistast aldrei í `simi_sidustaerd` sem ALLIR símar deila; **Leiðrétt 03.12.2026:** hæð zoomaðrar sýnar er sett í RAUNPIXLUM (`innerHeight / zoom` á height + min-height + max-height, `js/patches/535-sima-haed-synar.js`) því `vh` er þegar skalað inni í zoomuðum hnút og calc-reglan skildi eftir autt gat neðst (169 px við zoom 0,80, mælt 27.11.2026) (hér stóð: „hæðarregla `height:calc(100vh / min(1, var(--app-page-zoom,1)))`") [C#3058]. APP-PRÓFÍLAR (261): flutningurinn skrifaði lista úr 30 daga gömlu localStorage-eintaki yfir `app_profiles_json` (saveVordud tæmist á 20 s fresti — prófun verður að bíða ≥ 46 s) og eyddi síðum; nú þurrkeyrsla á skyndiminni, skrifað aðeins gildi sem var nýlesið (`select cfg:settings->>app_profiles_json`), skelin endurbyggð (`vaktaSidulista`) þegar þjónninn er ósammála. Brunakerfi-appið: `home:'brunaskra'`, sjálfgefið `['brunaskra','slokkvikerfi','arsskodun','sala','turbopaint']`, `'brunayfirlit'→'brunaskra'`. Mánaðartakkinn við ártölin (403 `.b403-manudur`, SOURCE SWITCH 199) er aftur í árröðinni — hann skrifar `arsskodun_customers[fid].inspect_month` og Ársskoðun les hann á undan facts/`v_skodunar_manudur`.

- **17.11.2026** — 17.11.2026 (útlitslota, mælt S26-hermun 980×1940 ?simikrom=2.38): raunstærð leturs á skjá = CSS-px × vistuð síðustærð s (virkt zoom ÷ krómhlutfall). Miðgildi: Kröfu yfirlit 4,5 dp (s 0,35), Ársskoðun 4,6 (læst), Svarstöð 5,3, Brunaskrá 6,6, Aðalmál 7,2, Sala 8,8, Rekstrarfélög 9,6; símasíður 446/449 ≈ 13 dp. Þetta eru vistuð val Agnars (s), svo „of smátt“ er ákvörðun um kvarða, ekki CSS-villa. Rekstrarfélög í appham: efsti hluti sýnar er ljósgrár (174,180,190) — hvítir titlar sem gera ráð fyrir dökka borðanum falla þar (2,09:1); 339 gefur titlinum blek í appham.

- **24.11.2026** — 153, pos.js, 402, 333, 338 og AGENTASKRA breyttust 17.–23.11 án útlitsyfirferðar. Öpp-villa 7 (zoom á f:-síðum í 333) er ósnert — sjálfgefið zoom bíður ákvörðunar. Engin útlitsbreyting í þessari umferð. (js/patches/153-arsskodun.js, js/pos.js, js/patches/402-brunastal-fyrirtaekjasida.js, js/patches/333-app-page-zoom.js, js/patches/338-sala-ars-profil-simi.js, docs/AGENTASKRA.md)
- **24.11.2026** — Í appham stimplar mobilenav.js ekki lengur padding-top á .view. 353 mælir haus og botnstiku. 333 setur ekki lengur fasta padding-top/bottom á .view í appham.
