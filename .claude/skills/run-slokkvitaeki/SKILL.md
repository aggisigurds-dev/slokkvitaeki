---
name: run-slokkvitaeki
description: Keyra, ræsa og stýra Slökkvitæki-appinu (slokkvitaeki.netlify.app) í hausalausum vafra úr Claude Code-lotu — opna sýn, smella, fylla reiti, keyra JS í síðunni og taka skjámynd, með ÖLL skrif stöðvuð. Lifandi útgáfa eða óbirt breyting úr vinnutrénu (--stadbundid). Notaðu þegar á að run / start / screenshot / drive appið, sannreyna lagfæringu í raunverulegu appi áður en sagt er „búið", eða skoða teikningu, söluleit eða prófíl eins og notandi sér hann. Kveikjuorð: keyra appið, opna appið, prófa í vafra, skjámynd, screenshot, run app, drive app, sannreyna í appinu, stöðvuð skrif.
---

# Keyra Slökkvitæki-appið

Appið er stök síða (`index.html` + `js/patches/*`) á Netlify, gögnin í Supabase. Það er keyrt með
`driver.cjs` í þessari möppu: hausalaus Chromium sem skráir sig inn sem „Lota (Claude)" (uid 10),
**stöðvar öll skrif** og keyrir skrefin þín í röð. Slóðir hér eru miðaðar við rót repósins (`slokkvitaeki/`).

## Forsendur

Ekkert að setja upp í Claude Code-gámnum: Playwright 1.63 er alþjóðlega uppsett (`/opt/node22/lib/node_modules`)
og Chromium er í `/opt/pw-browsers/chromium`. `HTTPS_PROXY` er þegar sett.

Innskráningarkaka (uid 10, ALDREI uid 1), myntuð með Supabase-tólinu:

```sql
select kaka from innri.lotu_koku(10, 1);
```

Kakan fer í umhverfisbreytu í SAMA Bash-kalli — aldrei í skrá, commit eða svar.

## Keyra (agent-leiðin)

```bash
HUB_USER='<kaka>' NODE_PATH=/opt/node22/lib/node_modules node .claude/skills/run-slokkvitaeki/driver.cjs [valkostir] [skref…]
```

| Valkostur | |
|---|---|
| `--stadbundid` | `index.html` og `js/`/`css/` úr vinnutrénu (óbirt breyting); föll og gögn af lifandi síðu |
| `--breidd 420 --haed 900` | gluggastærð (sjálfgefið 1600×1000) |
| `--ut <mappa>` | hvert myndir fara (sjálfgefið `$RUN_UT` eða `/tmp/slokk-run`) |

| Skref (í röð) | |
|---|---|
| `--syn <nafn>` | `App.switchView(...)` — `sala`, `counter`, `companies`, `brunakerfi`, `hreyfingarlisti` … (id-ið í `<div id="view-…">`) |
| `--js "<kóði>"` | keyrt í síðunni, `await` leyft; `return x` prentast sem JSON |
| `--fylla "<css>=<texti>"` · `--smella "<css>"` | Playwright fill / click |
| `--bida-eftir "<js-segð>"` | bíður þar til segðin er sönn (mest 120 s) — **nota þetta, ekki fasta bið** |
| `--bida <ms>` · `--mynd <nafn.png>` | föst bið · skjámynd af glugganum |

Úttakið endar alltaf á `■ stöðvuð skrif: N` og `■ JS-villur á síðu`. **Lestu myndina** (`Read`) áður en þú segir
nokkuð um útlitið.

**Dæmi 1 — teikning staðar (lifandi):**

```bash
HUB_USER='<kaka>' NODE_PATH=/opt/node22/lib/node_modules node .claude/skills/run-slokkvitaeki/driver.cjs \
  --js "const c=Companies.list.find(x=>+x.id===419); FloorPlan.open(419, c.nafn, []); return c.nafn" \
  --bida-eftir "window.FloorPlan && FloorPlan.bgImage && !document.getElementById('fp-saeki')" \
  --mynd teikning-419.png
```

**Dæmi 2 — söluleit í síma, óbirt breyting:**

```bash
HUB_USER='<kaka>' NODE_PATH=/opt/node22/lib/node_modules node .claude/skills/run-slokkvitaeki/driver.cjs --stadbundid --breidd 420 --haed 900 \
  --syn sala \
  --bida-eftir "!!document.getElementById('_ups-search')" \
  --fylla "#_ups-search=Keilisbraut 745" \
  --bida-eftir "/Keilisbraut/.test((document.getElementById('_ups-results')||{}).innerText||'')" \
  --js "return [...document.querySelectorAll('#_ups-results > *')].map(x=>x.innerText.replace(/\s+/g,' ').trim()).slice(0,3)" \
  --mynd sala-leit-420.png
```

**Dæmi 3 — innra fall án viðmóts** (flest PR snerta eitt fall): `--js` kallar það beint, t.d.
`--js "const r=await TeiknSaekja.finna(419); return r.dr.map(d=>d.lysing+' → '+JSON.stringify(TeiknSaekja.flokka(d).haed))"`.

## Stöðvuð skrif

POST/PATCH/PUT/DELETE á `supabase.co` (rest + storage), á `/api/` · `/.netlify/functions/` og á `*.vercel.app` fá 403.
Leyft: aðeins STABLE RPC-föll á listanum `LESFOLL` í driverinum (nýtt lesfall bætist þar; önnur RPC skrifa, t.d.
`app_settings_merge`) og teikningaföllin (`teikn-*`, `bygging-uppl`, `hus-upplysingar`), sem lesa aðeins. Appið skrifar
sjálft í bakgrunni við opnun — **eðlilegt að sjá**: `POST …/year_factcheck` (hver ræsing) og
`POST …/storage/v1/object/turbopaint/teikningar-mynd/…` (afrit teikningar þegar hún opnast).
Skref sem vistar fær 403 og appið sýnir villu sína: t.d. „Vista og bæta í brunakerfi" opnar þá tóman
Breyta-glugga, því `insert().single()` skilaði engu. Það er prófunin, ekki galli.

## Gildrur

- **Textapróf ljúga um hleðslu.** `!/Sæki teikninguna/.test(document.body.innerText)` var satt strax, af því
  hleðsluspjaldið (`#fp-saeki`, 438) var ekki enn búið til. Bíddu á ástandi: `FloorPlan.bgImage && !#fp-saeki`.
  Fast `--bida 3000` gaf mynd af „Sæki teikninguna…" (teikningin kom eftir ~9 s).
- **`Companies.list` raðir heita `nafn`, ekki `name`.** Rangt heiti gaf „Teikning —" án nafns.
- **`FloorPlan.bgImage` er ekki `<img>`** — `naturalWidth` er `undefined`; prófaðu aðeins að það sé til.
- **`window.fetch.__teikn463` hverfur** (seinni vafningar afrita ekki eigindir); `window.__teiknSaman463` stendur.
- **Vafrinn má ekki sækja sjálfur um proxy-inn.** Driverinn lætur Node sækja allt (`route.fetch`); beint vafrakall
  gefur `ERR_CONNECTION_RESET` / `ERR_TOO_MANY_RETRIES` (CLAUDE.md, 08. og 12.10.2026). `tools/bh-browser.cjs` hékk.
- **Ræsihulan (`.boot-veil`)** liggur yfir öllu þar til smellt er; driverinn smellir í (5,5) eftir hleðslu.
- **Lifandi síðan keyrir búnt (`/js/_bundle-*.js`), `--stadbundid` stöku skrárnar** úr `index.html`. Breyting sem sést
  staðbundið en ekki lifandi er óbirt — `build.json`-commitið stendur í fyrstu línu úttaksins.
- Myndirnar bera kúnnagögn: þær fara ekki í repó (opinbert).

## Bilanaleit

| Einkenni | Lausn |
|---|---|
| `waitForFunction` rennur út á ræsingu (180 s) | Kakan útrunnin (1–2 klst.) → mynta nýja |
| `page.fill: Timeout … #_ups-search` | Röng sýn: söluleitin er í `--syn sala`, ekki `pos`/`counter` |

## Mannleiðin

Opnaðu https://slokkvitaeki.netlify.app í vafra og skráðu þig inn. Gagnslaust hausalaust; agentar nota driverinn.
