---
name: deploy
description: >
  How to ship a change to slokkvitaeki.netlify.app safely — the git-push-only
  deploy discipline, why `node deploy.js` is forbidden (it silently wipes every
  serverless function), how the build-dist bundling works, why PR deploy-previews
  equal production, and how to revert a bad deploy. Use whenever you are about to
  commit/push/deploy the Slökkvitæki app, when a deploy looks wrong or stale, or
  when onboarding a machine to the deploy flow.
  Kveikjuorð: deploy, ýta, git push, deploy.js (bannað), revert, merge, keyra deploy merge, [deploy], backup fyrst, er deployið komið.
---

> Charlize: `select topic, fact from v_charlize_active where scope in ('slokkvitaeki','baedi','kerfi') and topic in ('deploy','git');` áður en þú breytir — tómt = óskráð. Lærdómur í lok lotu → skill `charlize`.

# Deploy — Slökkvitæki ehf web app

The app is edited from **4 machines**, each running Claude Code or Cursor. The single source
of truth is `master` on GitHub. Deploy = commit + push. Nothing else.

## 0. Deploy stoppa ekki — Lisbeth fer yfir EFTIR Á (Agnar 05.11.2026)
Hookurinn `brunaholf/tools/deploy-vordur.cjs` (PreToolUse á Bash) svarar `allow` við `[deploy]`-commit, `git push` með
`[deploy]`-haus, `netlify deploy`, `gh pr merge` og `git merge` — engin forskoðun, engin spurning til Agnars. Hvert deploy er
skráð í `~/.claude/lisbeth/yfirferd-bid.jsonl`; **kodafraedingur** (🖤 Lisbeth) fer yfir það á eftir (Agent `kodafraedingur`),
kallar á `kerfisrynir` (Stephen Hawking) ef viðmót/sími/öpp/RLS/fall er snert, og lagar/stillir það sem er rangt.
Þú þarft ekki að kalla á hana fyrir deploy. Staða: `node C:\projects\brunaholf\tools\deploy-vordur.cjs --stada --cwd <rót>`.

## 0b. Pre-push vörðurinn er AF (Agnar 10.11.2026)
`.githooks/pre-push` byrjar á `exit 0` — `git push` keyrir enga verði og þarf aldrei `--no-verify`. Ástæðan: hookurinn keyrði
`audit-all --static` (80 verðir, ~70 s), þar á meðal gagnaverði sem lesa lifandi sýnir, og stöðvaði birtingu á rekstrargögnum
(ósendar kröfur, skeytamiðlun) sem koma kóðanum ekki við. **Ekki kveikja aftur nema Agnar biðji um það.**
Í staðinn: keyrðu `node tools/audit-all.cjs --static` HANDVIRKT fyrir birtingu þegar þú snertir varðaða leið (reikningur OUT `10/233/254`,
kennitala `121/pos.js`, `payday-push.cjs`, readiness `153/187`), athugaðu `EXIT`, og SEGÐU Agnari frá rauðum vörðum — ekki þegja og ekki
stöðva birtinguna. GitHub Actions `audit.yml` keyrir verðina áfram eftir á.

## The one rule (07.09.2026: push samstillir, `[deploy]` birtir)
```bash
git pull origin master     # ALWAYS first — never deploy stale code over a teammate
# …edit, test locally (preview_start slokkvitaeki-dev), commit as Agnar…
git push origin master     # samstillir vélarnar fjórar — EKKERT deploy
git commit --allow-empty -m "[deploy] hvað fer út" && git push   # birtir — EINU SINNI í lok verks
```
Hvert framleiðslu-deploy kostar 15 Netlify-krítur (≈ 10 sent); 1.031 deploy á 20 dögum
(hver ýting = deploy) keyptu $10 pakka daglega. `deploy.yml` keyrir því aðeins þegar
FYRIRSÖGN haus-commits ýtingar ber `[deploy]` (merki í meginmáli gildir ekki; leiðrétt 24.12.2026: hér stóð
„haus-commit ýtingar ber `[deploy]`“), handvirkt (Run workflow), eða í morgunkeyrslu kl.
06:10 UTC sem deployar aðeins ef live `build.json` ≠ HEAD. Keyrslan gerir `build-dist.js`
→ `netlify-cli` og birtir **static-síðuna og föllin saman, atómískt**. Netlify's own Git
build is switched off for production (`[context.production] ignore = "exit 0"`), so PR
deploy-previews still build there but production comes only from Actions.
Morgunkeyrslan getur seinkað um klukkustundir hjá GitHub (14.09.2026 keyrði hún 12:37 og birti wip-haus 0a3f978): hálfkláruð breyting í sameiginlega vinnutrénu getur farið í loftið án `[deploy]`. [C#579]

## ⚠️ NEVER run `node deploy.js`
It uploads only the *static* files from one machine and **silently deletes every
serverless function** (`kt-lookup`, `geocode`, `email-send`, `postur-reply`, …) —
breaking kennitala lookup, maps, email and every `/api/*` until the next
`git push` rebuilds them. It also overwrites the live site with whatever stale code
that machine holds. The script is guarded to refuse to run; keep it that way.

## build-dist bundling (grep gotcha)
`build-dist.js` bundles the `js/patches/*.js` files (561, mælt 24.12.2026) into `js/_bundle-<n>.<hash>.js`; the number of
bundles varies (7 live 24.12.2026; leiðrétt 24.12.2026: hér stóð „~280 `js/patches/*.js` into 6 minified bundles“). esbuild
writes most Icelandic letters as uppercase `\xNN` escapes (`S\xE6kja`); only characters above U+00FF, such as „ “ —,
become `\uXXXX`. A raw `grep` for `„Sækja"` therefore usually misses (leiðrétt 30.12.2026: hér stóð „`\uXXXX`“, and the
recipe lacked `-i`, so it found nothing). To confirm a string shipped, unicode-escape the needle and grep
case-insensitively, because Python writes lowercase hex:
```bash
n=$(python3 -c "print('Sækja'.encode('unicode_escape').decode())")   # -> S\xe6kja
grep -ciF -- "$n" dist/js/_bundle-*.js
```
or grep the source `js/patches/` instead.

## Verify a deploy landed
- **Functions/logic**: grep the built bundle (unicode-escaped) or hit the `/api/*`
  route directly.
- **UI in an iframe/app-page**: pages are cache-busted with `?v=<Date.now()>`; a
  page that shows a version stamp (e.g. `UTGAFA`) is the fastest way to see whether
  the browser is on the new build. Bump such a stamp on every change.

## Revert a bad deploy
Each production deploy has a Netlify deploy id; a push without `[deploy]` creates none (leiðrétt 24.12.2026: hér stóð „Each push is a Netlify deploy id“). Restore a known-good one:
```bash
curl -X POST -H "Authorization: Bearer $NETLIFY_TOKEN" \
  https://api.netlify.com/api/v1/sites/$NETLIFY_SITE/deploys/$DEPLOY_ID/restore
```
`NETLIFY_SITE = d22039b2-75f2-4206-b543-7c6176f2d181`. Then fix forward on `master`
— a restore is a stopgap, not a commit.

## If CI is down and you MUST deploy by hand
Use the SAME command CI uses (never `deploy.js`), so functions come along:
```bash
node build-dist.js
npx netlify-cli@latest deploy --prod --dir=dist --functions=netlify/functions \
  --site=d22039b2-75f2-4206-b543-7c6176f2d181
```

## Vöktun eftir birtingu — gildrur (uppgjör lota 16.10.2026)
- Leita að **ASCII-streng** í live-búntinu, ekki íslenskum staf — búntið umritar stafina og vöktunin sagði „ekki lifandi" þótt það væri lifandi (12.10).
- `<script>`-tag sést ekki í index.html því build-dist bundlar patch-skrár → staðfesta með /build.json-stimpli eða lifandi bundle-grep, ekki Actions-lista (22.08, 25.09).
- Netlify 503 „Service Temporarily Unavailable" fellir birtingu (#1503, 21.09) → endurtaka með tómu `[deploy]`-commiti.
- Mynd af „lifandi" síðu getur sýnt gamla útgáfu — sannreyna build-stimpil áður en sagt er „lifandi".
- Sjálfvirka samstillingin (wip `[skip ci]` á 15 mín) getur gleypt varðaða/stöðvaða WIP-breytingu og ÖNNUR lota birt hana með sínu `[deploy]` (05.10, lifandi ~3 mín) — tvær lotur í sama tré semja um hvor birtir.
