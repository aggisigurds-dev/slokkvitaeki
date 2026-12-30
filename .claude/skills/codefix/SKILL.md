---
name: codefix
description: Kóðayfirferð sem finnur OG lagar bilanir í kerfunum þremur (Slökkvitæki, Brunahólf, Kjarni) með einni skipun. Hawking (kerfisrynir) stjórnar — les raunverulegar villur úr skrám, opnar hverja síðu, leitar að þekktum villumynstrum í kóðanum, lagar, prófar, birtir og sannreynir í loftinu. Notaðu þegar Agnar vill góða yfirferð á kóða, þegar eitthvað er „alltaf að bila", eða eftir stóra törn. Ein þekkt villa sem á að rekja víðar er skill villuleit; allsherjar úttekt með skýrslu er allsherjar-uttekt; hraði er frontend-profiler. Kveikjuorð — /codefix, codefix, kóðavillur, villur í kóða, laga kóða, yfirferð á kóða, önnur umferð, mætti kóða laga, fara yfir kerfin, virkar allt, Hawking lagaðu.
---
<!-- skipun-alls-stadar -->

# /codefix — finna, laga, sanna

Agnar 30.12.2026: „rent aðra umferð yfir slökkvitæki og brunahólf og Kjarna, hvort þú sjáir eitthvað meira sem mætti kóða
laga" og „verkferliscommand … sem setur í gang góða yfirferð /codefix". Þú (aðallotan) stýrir verkinu til enda, spyrð ekki um
leyfi milli skrefa (FAST UMBOÐ) og skilar stuttu svari. Afurðin er **lagaðar villur**, ekki listi.

**Verkið** er textinn sem fylgdi skipuninni:

| Skrifað | Gert |
|---|---|
| `/codefix` | Allt ferlið á öllum þremur kerfum |
| `/codefix slokkvitaeki` · `brunaholf` · `kjarni` | Allt ferlið á einu kerfi |
| `/codefix <síða eða lýsing>` | Skref 1–5 á því eina, og mynstrið rakið víðar |
| `/codefix vakt` | Aðeins skref 1: hvað hefur bilað síðan síðast, og laga það |

## Teymið

| Agent | Á | Kallaður |
|---|---|---|
| `kerfisrynir` 🌌 Hawking | Stjórnar. Metur hvað er villa og hvað er mæligalli, lagar, heldur mynstralistanum | ALLTAF |
| `kodafraedingur` 🖤 Lisbeth | Rétt aðferð í slokkvitaeki og brunaholf, tvítök | Les hvort repó um sig; dæmir lagfæringu Hawkings |
| `kjarni-vefur` 🕶️ Neo | Kóði Kjarna (Next, Vercel) | Les Kjarna; lagar þar |
| `netvordur` | Varðar leiðir: 10/233/254, 121/pos.js, payday-push, 153/187 | Áður en slík lína er snert |
| `kerfisheilsa` 🩺 | Er þetta kóðinn, eða Supabase/Netlify? | Þegar margt bilar í einu |

Reglurnar standa í skrám agentanna. Lestu þær þar.

## 1. Raunverulegar villur fyrst (10 mín, segir oftast mest)

Keyrðu `scripts/villur.sql` (hlutarnir þrír) með Supabase-tólinu og Vercel-tólið `get_runtime_errors` á báðum Kjarna-verkefnunum. Þar sést:
óleystar raðir í `villur` og `app_problems` · tímasett verk sem féllu · villur gagnagrunnsins · slóðir sem svara 4xx/5xx.
Flokkaðu hverja: **kóðavilla** · **gögn vantar og það er eðlilegt** · **mín eigin mæling** · **þjónusta niðri**. Endurtekin villa
sem enginn kvartaði yfir er samt villa: kveikja sem gleypir villuna í `raise warning` þegir í viðmótinu.

## 2. Lesa kóðann — þrír agentar samhliða, aðeins lestur

Ræstu í EINU skeyti: Lisbeth á slokkvitaeki, Lisbeth á brunaholf, Neo á Kjarna. Hver fær `references/villumynstur.md`, vinnutréð sitt
(alltaf eigið `git worktree` af origin, aldrei aðalmöppuna), þakið „mest 12 fundir, skrá:lína, hvað notandinn gerir og hvað fer
úrskeiðis, STAÐFEST eða GRUNUR", og skipunina að breyta engu. Þeir keyra ekki vafra.

## 3. Opna hverja síðu, tölva og sími

`tools/maelingar/virknisopur.cjs` (haus skrárinnar segir hvernig). Skrif eru hleruð. Hann skráir JS-villur, köll sem falla, auðar síður,
„Sæki…" sem klárast ekki og lárétt skrun á síma. **Mest tveir straumar, aldrei nálægt 23:05, 01:05 eða 05:05 UTC** (afritin; þannig
fraus grunnurinn 30.12.2026).

**Áður en sópurinn er tekinn trúanlegur:** POST-kall sem LES (RPC) fær gervisvar `[]` og síðan hrynur af því. Bættu RPC-heitinu á
lestrarlistann í sópnum og mældu aftur. Auður flipi getur verið innfelld síða. 404/406 á einni röð þýðir oft „engin röð", ekki bilun.

## 4. Laga

1. Staðfestu hvern fund sjálf(ur): lestu línurnar, endurtaktu villuna. Fundur agents er tilgáta.
2. Skrifaðu prófið fyrst og sjáðu það falla á gamla kóðanum. Lagaðu svo minnstu breytinguna sem dugar.
3. Rektu mynstrið víðar (skill `variant-analysis`) og lagaðu systkinin í sömu umferð.
4. Gagnagrunnsfall: sæktu lifandi skilgreiningu (`pg_get_functiondef`), breyttu þeirri, vistaðu í `sql/` OG í upprunaskránni.
5. Fundur sem reynist rangur fer í `references/villumynstur.md` undir „Sýnist villa en er það ekki" svo hann finnist ekki aftur.

## 5. Prófa, birta, sannreyna

slokkvitaeki: skill `profa-fyrir-birtingu` og `node tools/audit-all.cjs --static`. brunaholf: `node --test test/*.test.js`. Kjarni: typecheck
og build á Vercel. Berðu rautt saman við hreint origin áður en þú kennir þér um það. Commit aðeins sé „fail 0" (`if`, ekki `;`).
Birta með einu `[deploy]` per repó, lesa `build.json`, opna svo SÍÐUNA SEM VAR LÖGUÐ á lifandi vef. Kjarni birtist af `git push` á main.

## 6. Skil

- Nýtt mynstur → `references/villumynstur.md` (einkenni · hvar leitað · rétt leið) og ein lína í lærdóm Hawkings:
  `node tools/agent.cjs --skra "<lærdómur>" --agent kerfisrynir`. Charlize: `node tools/minni.cjs --skra … --topic villuleit`.
- Svarið til Agnars, á mannamáli: hvað var bilað fyrir notandann, hvað er lagað og hvernig sannreynt, hvað er ósannreynt, hvað er hans að
  ákveða. Engar skráarslóðir nema hann spyrji.

## Mörk

Ekkert fer út úr húsi, engu er eytt, engu verði eða kennitölu breytt. Peningalína (upphæð, VSK, afsláttur, reikningsnúmer) er aðeins
löguð með prófi sem sýnir fyrir og eftir, og nefnd sér í svarinu. Öryggisstillingar (RLS) eru ákvörðun Agnars. Hreyfi önnur lota sömu
skrá: vinna í eigin vinnutré og sameina, aldrei yfirskrifa.

**Svari Agent-tólið `Agent type '…' not found`:** `node tools/agenta-bendlar.cjs --sync` í slokkvitaeki, og ræstu agentinn á meðan sem
`general-purpose` með skrána hans orðrétt.
