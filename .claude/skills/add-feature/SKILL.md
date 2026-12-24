---
name: add-feature
description: >
  How to add a feature to the Slökkvitæki app — the js/patches/NNN-name.js
  convention and the <script> tag in index.html, the self-contained IIFE pattern
  (getSB / esc / toast), how DB access works (window.DB.sb, starfsmannatákn,
  RLS á og anon les ekkert), when to add a server-side Netlify function (AI/secret work),
  and how to verify the bundle before pushing. Use when adding any new view, board,
  button, or behavior to the app, or a new /api endpoint.
  Kveikjuorð: nýr flipi, nýtt borð, nýtt API, patch, add-feature, nýr hnappur, ný síða, nýtt view.
---

> Charlize: `select topic, fact from v_charlize_active where scope in ('slokkvitaeki','baedi','kerfi') and topic in ('kerfi','bord-flettur');` áður en þú breytir — tómt = óskráð. Lærdómur í lok lotu → skill `charlize`.

# Add a feature — Slökkvitæki app

No framework, no bundler-at-author-time. A feature is a **new patch file plus a
script tag**; `build-dist.js` bundles them at deploy.

## Client feature = one new patch
1. New file `js/patches/NNN-name.js` — next free number (highest is 588, mælt 24.12.2026; leiðrétt 24.12.2026: hér stóð „currently 506+“; check
   `ls js/patches | grep -oE '^[0-9]+' | sort -n | tail`).
2. Wrap it as a **guarded IIFE** and expose a small API:
   ```js
   (() => {
     if (window.MyThing) return;
     const esc = (s) => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
     const getSB = () => (window.DB && window.DB.sb) || null;   // Supabase client
     // …CSS via an id-guarded <style>, modal via backdrop+panel divs on body…
     window.MyThing = { open };
   })();
   ```
   Good self-contained references: `js/patches/306-snoggskodun.js` (read-only modal),
   `js/patches/308-postur-ai-triage.js` (reads + writes + calls an /api function).
3. Add the tag in `index.html`, next to the others, cache-busted:
   ```html
   <script defer src="/js/patches/NNN-name.js?v=YYYYMMDDx"></script>
   ```
4. Deploy = `git push` to master with `[deploy]` in the SUBJECT line of the head commit → CI (see the **deploy** skill; leiðrétt 24.12.2026: hér stóð „Deploy via `git push` → CI“). Never edit the big
   bundles by hand.

## Teiknaðu þannig að viðmótið hoppi ekki (regla frá 23.09.2026)

Teiknir pappinn þinn lista með `rot.innerHTML = …` þá hverfur allt sem hékk í gamla trénu: skrunstaðan (líka lárétta
skrunið á síma), fókusinn í reitnum sem verið er að skrifa í og textavalið. Notandinn lendir aftur á topp listans eftir
hvern smell. Notaðu hjálparann `js/patches/388-stodugt-vidmot.js`:

```js
const aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(rot) : null;
rot.innerHTML = …;
if (aftur) aftur();   // strax á eftir, í SAMA tifi
```

- **Bíddu með endurteikningu meðan notandinn skrifar** — teiknaðu við `focusout` í staðinn (`erAdSkrifa()` í 153).
- **Geymdu ekki ástand í DOM-inu einu** (hvaða kort eru opin o.þ.h.) — það tapast við hverja teikningu (`_opin` í 175).
- **Uppfærðu hnútinn sem breyttist** þegar gögn lenda, í stað þess að rífa hann út og byggja aftur. Hnútur sem hverfur
  og birtist aftur ER blikkið sem sést (`endurbyggjaArsreiti()` í 187). Mörg svör sem lenda á víxl → ein samandregin
  endurbygging.
- **Samtíma hleðslur eiga að deila einni sókn** (`_loadP`-mynstrið í 153 `loadAll()`), annars yfirskrifar síðasta svarið hin.

Sönnun á að teiknunarbreyting breyti engum rökum: taktu fingrafar af reitunum (klasar + texti), rífðu þá svo handvirkt
út í vafranum, láttu gömlu leiðina byggja þá upp á nýtt og berðu saman. Fingrafar milli tveggja SÍÐUHLEÐSLNA er
ómarktækt — hleðslararnir lenda á mismunandi tíma.

## Nýtt form eða verðlistatakki — skráðu það, ekki breyta 201/502 (11.11.2026)

- Nýtt tilboðs-/samningsform á „Tilboð & samningar": `TilbodHub.skra(tegund, { label, stutt, plata, flokkur, takki, titill, opna, html, undir })`.
  Síðan bætir sjálf við takka, röð í „Vistuð form", breyta/prenta og teljara. Notaðu `TilbodHub.vf` (modal, docShell, printDoc, getHub,
  saveHub, grp, fmtKr, pn …) svo formið líti út og vistist eins og hin. Fyrirmynd: `js/patches/503-sprinkler-samningur.js`.
- Takki í haus verðlista (502): `Verdlistar.hausTakki(listaId, { texti, titill, smellur })`.
- Tómur verðreitur er `null`, ekki 0 — prentast sem auð lína. Aldrei fundið upp verð í samning eða tilboð.
- Takki í haus þjónustuglugganna í 410 (Slökkvitæki · Brunakerfi · Slökkvikerfi): `ThjonustuTengingar.hausTakki({ texti, titill, smellur(flokkur) })`;
  `Verdlistar.hausTakki('*', …)` nær til allra lista í 502; `TilbodHub.tol({ texti, titill, smellur })` setur verkfærataka hjá Verðskrá.
- Próf á glugga sem þarf RAUNGÖGN til að teikna sig: `await Uppgerd.blandad()` — lestur fer á þjóninn, skrif eru uppgerð og skráð
  (`Uppgerd.sala()` skilar tómu úr öllum töflum, þá sýnist listinn tómur).
- Gátreitur inni í `label` erfir `label input{width:100%}` — gefðu honum sértækari reglu, annars teygist hann yfir formið (505).
- Ytri vefþjónusta úr vafra: prófaðu í vafranum, ekki með curl — forskoðun (OPTIONS) getur fallið þótt GET virki (Hagstofa, 503).

## Data access
- `window.DB.sb` is the Supabase client (publishable key from `js/config.js`).
- Core tables (incl. `thjonustubeidni`, `uttaeki`, `solur`) have **RLS ON** since 23.11.2026: signed-in staff
  (role `authenticated`) read and write through a policy, anon gets nothing (mælt 24.12.2026). A new table the
  client needs gets RLS on + policy + grants to `authenticated` only — pattern: `sql/2026-11-23_rls_starfsfolk.sql`;
  ask `oryggi` first (leiðrétt 24.12.2026: hér stóð „Many app tables have RLS disabled … New tables should mirror that access (RLS off + grants to anon/authenticated)“).
- Additive schema changes (new nullable columns, new tables) are safe without a
  backup; destructive ones need a backup + Agnar's go-ahead.

## Server feature = a Netlify function (only when you need a secret)
AI calls, third-party API keys, anything that must stay off the client → a function
in `netlify/functions/`. v2 style, ESM:
```js
export default async (req) => { /* … */ };
export const config = { path: '/api/my-endpoint' };
```
- Model of record for an AI endpoint: `netlify/functions/tv-summary.js` /
  `postur-triage.js` — Haiku (`claude-haiku-4-5-20251001`); `postur-reply.js` — `claude-sonnet-5`, because its text goes
  to customers in Icelandic (leiðrétt 24.12.2026: hér stóð „Haiku“ um öll þrjú). `ANTHROPIC_API_KEY`, `cors()`/`j()` helpers.
- `/api/*` calls auto-get the `x-eldklar-key` header from `js/patches/290-api-key-header.js`,
  but that header is not a login. A new endpoint calls the staff gate itself, first line of the handler:
  `const h = await Hlid.vefHlid(req); if (h) return h;` (`_starfshlid.cjs`; `{ innri: true }` if a server function calls it)
  (leiðrétt 24.12.2026: hér stóð „so a new endpoint gets auth for free“).

## Verify before you push
```bash
node --check js/patches/NNN-name.js        # syntax
node build-dist.js                          # bundles; must succeed
grep -rl "MyThing" dist/                    # confirm it bundled
```
Grep gotcha: esbuild writes broddstafir as `\uXXXX` in the bundle — unicode-escape
your Icelandic needle (`python3 -c "print('Sækja'.encode('unicode_escape').decode())"`)
or grep the source instead.

## Hlutur inni í hnút sem ANNAR pappi teiknar (10.11.2026)
Dæmi: takkaröðin í Vörur og þjónustu (vorur.js teiknar, 469 og 502 bæta við). Settu hlutinn inn aftur með MutationObserver, snertu DOM
aðeins þegar hann vantar eða er úreltur (undirskrift í `dataset`), og **treystu ekki á `requestAnimationFrame` eitt** — það keyrir ekki í
földum/huldum glugga þótt `document.hidden` sé false (mælt: takkar 502 birtust ekki). `setTimeout` til vara; sá sem kemur fyrr teiknar.

Gögn sem margar vélar breyta í `app_settings`: eitt skrif í einu per lykil (biðröð) + úreldingarvörður (`u`) — sjá `vista()` í
`js/patches/502-verdlistar.js`. `app_settings_merge` sameinar djúpt en FYLKI yfirskrifast heil.

## Próf án skrifa á lifandi gögn (10.11.2026)
Dev-þjónninn (`preview_start slokkvitaeki-dev`) talar við LIFANDI Supabase, og Claude er neitað um raunskrif þangað í prófi. Hladdu
`tools/prof-uppgerd-skrif.js` í vafrann ÁÐUR en þú smellir á neitt sem vistar:

```js
(0, eval)(await fetch('/tools/prof-uppgerd-skrif.js').then(r => r.text()));
await Uppgerd.stillingar({ verdlistar: { /* sáð gögn */ } });   // app_settings í minni — verðlistar, stillingar; aðrar töflur lesa raungögn
Uppgerd.sala();                                                  // kassinn: ALLAR töflur uppgerðar (insert á solur skilar röð)
// …smelltu í gegnum raunverulegt viðmót…
Uppgerd.skrif();                                                 // það sem hefði verið skrifað, í röð
```

Skrifvörnin fellur við endurhleðslu. Gildrurnar (tvítöku-vörn kassans, QR-miðaglugginn, rAF í földum glugga, `find` þekkir `title`) standa
í haus skráarinnar. **Þetta sannar hvað kóðinn SENDIR, ekki að þjónninn taki við því** — segðu hreint út að raunveruleg vistun sé óprófuð,
og sannreyndu þjónshliðina með lesfyrirspurn þar sem hægt er (t.d. `select public.jsonb_deep_merge(a, b)` fyrir `app_settings`).

Breidd: mældu `efni.scrollWidth - efni.clientWidth` við 375, 1024 og 1400 px (`resize_window`) — átta dálka ritill þarf ~1100 px og
flæddi út fyrir við 1024 (502; lausn: spjald per röð með `data-l`-merktum reitum undir 1150 px).
