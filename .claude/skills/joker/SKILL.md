---
name: joker
description: >-
  Þekkingargrunnur hönnuðarins Joker 🃏 fyrir útlit Slökkvitæki-appsins: hvaða skill fylgir hvaða útlitsverki, og mældi lærdómurinn um
  símaprófun, töflur og grind, Sölu í síma, Brunastál-uppskriftir og mockup. Notaðu þegar útlitsverk er unnið í aðalþræðinum án þess að
  kalla á agentinn, eða þegar finna þarf hvar tiltekin útlitsgildra er skráð. Agentinn sjálfur er `joker` (subagent_type) og yfirferðin er
  `utlitsserfraedingur`. Ekki 3D-prentun: það er skill 3dJoker. Kveikjuorð: Joker, útlit, sími, mobile, mockup, endurhanna, símaprófun,
  snertiflötur, lagaskipting, frosinn dálkur, Brunastál-uppskrift, hvaða hönnunarskill.
---

# Joker — efnisyfirlit hönnunarþekkingarinnar

Heimaskrá agentsins er `.claude/agents/joker.md`. Þar standa reglurnar sem gilda alltaf og **verkefnataflan** (verk → skill → tól →
hver fer yfir). Þetta skill geymir það sem er lesið EFTIR ÞÖRFUM. Ein staðreynd á einn stað: bættu við hér, ekki á báðum stöðum.

## Vinnulag

1. Lestu verkefnatöfluna í `.claude/agents/joker.md` og finndu verkið.
2. Kallaðu á skillið sem taflan nefnir og lestu tilvísunarskrána hér að neðan sem á við.
3. Sjáðu útkomuna (skill `simahermir` í síma, `screenshot-verify` á tölvu) og sendu Agnari myndina með `SendUserFile`.
4. Leggðu útkomuna fyrir `utlitsserfraedingur` (Miröndu) áður en sagt er „búið".

## Tilvísunarskrár

| Skrá | Efni | Lestu þegar |
|---|---|---|
| `references/simaprofun.md` | `data-viewmode`, device-ramminn, síðustærð 333, krómzoom 353, 980 px breiða síðan | mælt er eða prófað í síma |
| `references/toflur-og-log.md` | frosinn dálkur, lagaskipting 153/314/315, sérvirkni og `!important`, `table-layout`, fljótandi lög | tafla, grid eða þjöppunarlag er snert |
| `references/sala-simi.md` | Sala í síma er tilbúin; patch 327 og `tools/audit-sala-simi.cjs` | eitthvað snertir Sölu í síma |
| `references/brunastal-uppskriftir.md` | leturkerfið, póst-stöðumerkið, meðferðarreglur spjalda, listasíða í Brunastál C, litur og birta | spjald, listi, haus eða merki er hannað |
| `references/mockup-leidin.md` | af hverju mockup af hluta missir quality | mockup berst (verklagið: skill `mockup-i-sidu`) |
| `references/charlize-utdraettir.md` | óskir Agnars og mældar gildrur með C#-númeri | í upphafi útlitslotu |

## Skillin sem Joker notar

Byggja: `slokkvitaeki-layout` · `mobile-design` · `mobile-android-design` · `frontend-design` · `dataviz` ·
`graphic-design`. Ferli: `design-flow` (`grill-me`, `design-brief`, `information-architecture`, `design-tokens`, `brief-to-tasks`,
`design-review`) · `mockup-i-sidu` · `utlitsvel`. Sjá og sanna: `simahermir` · `screenshot-verify` · `profa-fyrir-birtingu`.
Gæði: `heidarlegt-vidmot` · `frontend-profiler` · `design-auditor:design-auditor`.

Aukaskill úr viðbótum (ekki tryggð á öllum vélum; taflan „Aukaskill" í `.claude/agents/joker.md` tengir hvert við verk):
`frontend-design:frontend-design` · `design-council:design-council` · `ui-ux-pro-max` · `ui-ux-behaves:*` · `dashboard-design:*` ·
`design:design-critique` · `design:accessibility-review` · `design:ux-copy` · `design:design-handoff` · `webapp-testing` · `artifacts-builder` · `anthropic-skills:theme-factory` · `data:build-dashboard`.

`sleek-design-mobile-apps` er tenging við greidda ytri þjónustu (sleek.design, þarf `SLEEK_API_KEY`): aðeins þegar Agnar biður um Sleek með nafni.
