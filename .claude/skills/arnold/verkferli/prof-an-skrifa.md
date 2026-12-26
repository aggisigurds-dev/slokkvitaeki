# Próf án skrifa

## Prófunaraðferð — sannreyna án þess að snerta gögn

Staðbundin forskoðun og lifandi síða skrifa í **framleiðslugögnin**. Hver prófun lokar því fyrir skrif fyrst.

**Í Claude Code-gámnum (skýjalotu): notaðu skill `run-slokkvitaeki`** (13.12.2026). Driverinn
`.claude/skills/run-slokkvitaeki/driver.cjs` opnar appið hausalaust, skráir sig inn sem uid 10, stöðvar ÖLL skrif á
netlaginu (Supabase, Storage, /api/) og keyrir skrefin í röð. Teikning staðar, beðið þar til hún er komin:

```bash
HUB_USER='<kaka>' NODE_PATH=/opt/node22/lib/node_modules node .claude/skills/run-slokkvitaeki/driver.cjs \
  --js "const c=Companies.list.find(x=>+x.id===419); FloorPlan.open(419, c.nafn, []); return c.nafn" \
  --bida-eftir "window.FloorPlan && FloorPlan.bgImage && !document.getElementById('fp-saeki')" \
  --mynd teikning-419.png
```

Hæðir og blaðaflokkun án viðmóts: `--js "const r=await TeiknSaekja.finna(<id>); return r.dr.map(d=>d.lysing+' → '+JSON.stringify(TeiknSaekja.flokka(d).haed))"`.
Teikningin er komin þegar `FloorPlan.bgImage` er til og `#fp-saeki` horfið (~9 s á Hafnarfjarðarblaði); textapróf á
„Sæki teikninguna…" var satt áður en spjaldið birtist og gaf mynd af hleðsluskjánum. Í vafra á Windows-vélinni gildir
yfirskriftin hér að neðan áfram:

```js
const f = DB.sb.from.bind(DB.sb);
DB.sb.from = t => { const q = f(t); for (const m of ['insert','update','upsert','delete'])
  q[m] = () => { const rej = {error:{message:'próf'},data:null};
    const ch = {select:()=>ch, eq:()=>ch, match:()=>ch, in:()=>ch, single:()=>ch, maybeSingle:()=>ch,
                then:(r,j)=>Promise.resolve(rej).then(r,j)}; return ch; }; return q; };
```

Þegar Agnar leyfir prufuvistun: hleyptu aðeins skrifum á `teikning_bord` í gegn með `company_id` þess fyrirtækis. Appið skrifar
þar með skilyrtu `update` (eða `insert` á nýjan stað) síðan 24.12.2026; hér stóð `upsert`.

- **Innbyggði vafraglugginn (Browser pane) er oft falinn** — þá keyrir `requestAnimationFrame` ekki og pdf.js klárar
  aldrei að teikna; tímamælingar þar eru rangar. Notaðu **headless Chromium** (Playwright úr
  `%APPDATA%/npm/node_modules/@playwright/cli/node_modules/playwright`, `executablePath` =
  `%LOCALAPPDATA%/ms-playwright/chromium-1228/chrome-win64/chrome.exe`).
- **S26-hermun:** gluggi 980 px breiður (+ hár), slóð `/?app=fjarmal&simikrom=2.38`. Síminn setur **CSS-zoom (~2,4)**
  á síðuna: `getBoundingClientRect`/`clientX` eru í skjá-px en `style.width`/`translate` í staðbundnum px — deildu með
  `rect.width / offsetWidth`. Gleymist það teygist yfirlagið (veggir, skilti) út fyrir teikninguna og dráttur fer
  2,4× hraðar en fingurinn.
- **Mældu, ekki giska:** 100 px dráttur á að færa teikninguna 100 px; yfirlagið á að vera jafnstórt glugganum; telja
  hlustara ef eitthvað gerist tvisvar (hlustarar sem bætast við á hverri opnun ollu 2×, 3× drætti).
- Opnaðu með `Companies.opnaTeikningu(id)` (sama leið og prófíllinn — tækjalistinn fylgir), dragðu úr tækjaræmunni
  og berðu saman: hnitin þar sem sleppt var = hnitin í minni = hnitin á þjóninum eftir Vista = hnitin eftir opnun aftur.
- **Skiptu líka um hæð STRAX eftir opnun** (26.12.2026): skarpa útgáfan af 1. hæð er teiknuð úr PDF og kemur allt að 8 sek. seinna. Hún lagðist yfir
  2. hæð: texti í stað grunnmyndar, og skurður af röngu blaði vistaðist. Haltu svari `teikn-pdf` eftir í prófinu (`route.fetch`, bíða, `fulfill`) svo hún
  komi örugglega á eftir smellinum; próf sem bíður eftir hverri hæð sér þetta aldrei.
- **Gildrur sem fundust:** stórar PDF (10 MB) klipptust þegar tímamörk náðu líka yfir lestur svarsins (teikn-pdf, lagað);
  `.pdf.info` (Reykjavík) og `.pdf` (Hafnarfjörður) þurfa bæði að vera leyfð þar sem PDF-slóð er búin til; skipt um hæð
  verður að núllstilla hliðrun skurðarins (annars lenda tæki 2. hæðar skurði 1. hæðar frá sínum stað).
