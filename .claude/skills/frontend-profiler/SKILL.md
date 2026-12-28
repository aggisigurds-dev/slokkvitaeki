---
name: frontend-profiler
description: Finnur sjálfvirkar DOM-lykkjur, pappa sem berjast um sama DOM-ið, layout-thrashing og örgjörva-/rafhlöðuleka í Slökkvitæki-appinu (vanilla JS, 560+ pappar, ekkert framework). Kveikjuorð — „render loop", „thrashing", „étur örgjörva", „rafhlaða", „hleður endalaust", „flöktir", „debounce hleypur aldrei", „infinite loop", „34 sinnum á sekúndu".
---

# Frontend profiler — Slökkvitæki-appið

Appið er ekki React/Vue. Það er 561 sjálfstæður pappi (`js/patches/*.js`) og allir mega snerta
sama DOM-ið, og **222 þeirra eiga MutationObserver** (mælt 24.12.2026; leiðrétt 24.12.2026: hér stóð „~324“ og „165“). Lykkjurnar hér heita því ekki `useEffect` með
ranga dependency-fylkingu, heldur:

| Mynstur | Dæmi (fundið 06.09.2026) | Afleiðing |
|---|---|---|
| **Tveir pappar berjast um sama hnút** — annar setur inn, hinn fjarlægir, báðir í MutationObserver | 01-sala-suite (`ensureButton` í observer+rAF) vs 06-pos-fixes (`removeToolButtons` í observer) | 5 takkar × 34×/s = 170 body-breytingar/s, endalaust |
| **„Idempotent" pappi sem er það ekki** — ber saman við texta sem vafrinn skrifar öðruvísi | 244-sidebar-svg-icons: `spec.d` (`<path/>`) ≠ `svg.innerHTML` (`<path></path>`) → táknið fjarlægt+sett inn í hverri umferð | ~1.170 remove+insertBefore/s á 62 nav-tökkum |
| **Debounce sem hleypur aldrei** af því síðan er aldrei róleg | 358 (150 ms debounce) — síðan mældist með ~2.500 breytingar/s | Reiturinn birtist aldrei; „virkar ekki" |
| **Observer sem skrifar það sem hann horfir á** án marks/undirskriftar | 295 var með þetta 2026-08 (lagað með `dataset.sig`) | 150 ms endurteikning að eilífu |
| `setInterval` < 1 s sem skrifar DOM án þess að athuga hvort nokkuð breyttist | 00-legacy á 17 interval | Stöðugt flökt, rafhlaða |
| **Útlitslestur í vakt** (`getComputedStyle`, `offsetParent`, `getBoundingClientRect`, `getClientRects`, að lesa *eða skrifa* `scrollTop`) sem keyrir við hverja breytingu, líka fyrir falið borð | 13.10.2026, ræsing: 73 (`getClientRects` 368 ms), 368 (`scrollTop` 205 ms), 409 (`view.getBoundingClientRect` 123 ms), 376/234/00-legacy (stíll falins borðs 215–252 ms) | Hver lestur þvingar stíl/útlit ofan á það sem ramminn reiknar hvort eð er. **Kostnaðurinn FÆRIST á næsta lesanda** þegar einn er lagaður — mældu heildina, ekki bara skrána |

**Falið borð án útlitslesturs:** `.view` er `display:none` í app.css nema `.active` eða stílað beint, svo
`const sd = v.style.display; if (sd === 'none' || (!sd && !v.classList.contains('active'))) return;` svarar
„falið" án þess að snerta útlit. Borðin eru bein börn `<body>`: í „sýnilegar rætur"-leit dugar `classList.contains('view')`
í stað `getClientRects()`. Skrunstaða: merktu stök sem fá `scroll`-atburð og lestu aðeins þau (368 `vaktaSkrun`).

**Skönnun á tímamæli — `DomKynslod` (252, 13.10.2026).** Í kyrrstöðu breytist DOM-ið nær aldrei (mælt: 1 breyting á 10 s,
klukkan), en tugir `setInterval`-skanna gengu í gegnum ~92 þús. hnúta hver: 2,1 s örgjörvi á 20 s. Ein óinngjöfuð vakt telur
breytingar (hnútar, eigindir, texti):
- `if (window.DomKynslod && !DomKynslod.breytt('skrá:verk')) return;` fremst í tímamælinum — umferð sleppt ef ekkert breyttist.
  Velti niðurstaðan líka á gögnum í JS, settu útgáfu þeirra í lykilinn (`'103:' + DB.cache.units.length`) eða athugaðu hliðið
  EFTIR gagnaskilyrðin (222).
- `DomKynslod.qs(sel)` í stað `document.querySelector(sel)` fyrir stak sem er oftast ekki til — leit sem finnur ekkert gengur í
  gegnum allt skjalið.
- Aldrei fyrir `.value`, `:focus`/`:checked`, `location`, gluggastærð eða skuggarætur (vaktin sér ekki þangað).
- `requestAnimationFrame`-lykkja sem keyrir alla ævi síðunnar á að sofa þegar hún hefur ekkert að gera (438: vaknar við opnun
  gluggans — vakt á beinum börnum body, því `FloorPlan.open` býr til NÝJAN glugga í hvert sinn).

## 1. Mæla FYRST — aldrei giska

Í Browser-pane (eða DevTools) á lifandi síðunni. **0–5 breytingar/s í kyrrstöðu er eðlilegt;
>30/s er galli; >500/s er lykkja.**

```js
// A. Hve mikið hreyfist og HVAR (2 s)
const sl=ms=>new Promise(r=>setTimeout(r,ms)); const t={}; let n=0;
const mo=new MutationObserver(ms=>{for(const m of ms){n++;const x=m.target;
  const k=(x.nodeType===1?(x.id?'#'+x.id:x.tagName+'.'+(x.className||'').toString().slice(0,22)):x.nodeName)+':'+m.type;
  t[k]=(t[k]||0)+1;}});
mo.observe(document.documentElement,{childList:true,subtree:true,attributes:true,characterData:true});
await sl(2000); mo.disconnect();
({perSec:Math.round(n/2), top:Object.entries(t).sort((a,b)=>b[1]-a[1]).slice(0,8)})
```

```js
// B. HVER skrifar — krókar á DOM-aðferðir + stack (1 s). Skiptu isTarget út fyrir hnútinn úr A.
const isTarget=el=>!!(el&&el.classList&&el.classList.contains('vnav-btn'));
const st={}, P=Node.prototype, E=Element.prototype;
function rec(k){const s=(new Error().stack||'').split('\n').slice(2,6).map(x=>x.trim().replace(/^at /,'')).join(' <- ');st[k+' | '+s]=(st[k+' | '+s]||0)+1;}
const o={ib:P.insertBefore,rc:P.removeChild,ac:P.appendChild,rm:E.remove};
P.insertBefore=function(a,b){if(isTarget(this))rec('insertBefore');return o.ib.call(this,a,b)};
P.removeChild=function(a){if(isTarget(this))rec('removeChild');return o.rc.call(this,a)};
P.appendChild=function(a){if(isTarget(this))rec('appendChild');return o.ac.call(this,a)};
E.remove=function(){if(isTarget(this.parentNode))rec('child.remove');return o.rm.apply(this,arguments)};
const d=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
Object.defineProperty(Element.prototype,'innerHTML',{configurable:true,get:d.get,set:function(v){if(isTarget(this))rec('innerHTML');return d.set.call(this,v)}});
await new Promise(r=>setTimeout(r,1000));
P.insertBefore=o.ib;P.removeChild=o.rc;P.appendChild=o.ac;E.remove=o.rm;Object.defineProperty(Element.prototype,'innerHTML',d);
Object.entries(st).sort((a,b)=>b[1]-a[1]).slice(0,4)
```

Stack-ið vísar í `_bundle-N.<hash>.js:LÍNA:DÁLKUR`. Lesa minified kóðann þar (`sed -n LÍNAp dist/js/_bundle-N.*.js | cut -c DÁLKUR-500...`) og finna sérkenni (klasanafn, id, `data-*`) → `grep -ln` í `js/patches/`. Til dæmis `data-sb-svg` → 244.

## 2. Kyrrstöðu-yfirferð (candidate-listi, ekki dómur)

```bash
for f in $(grep -l "new MutationObserver" js/patches/*.js js/*.js); do
  w=$(grep -c "innerHTML\s*=\|insertBefore(\|appendChild(\|\.remove()\|replaceChildren(\|insertAdjacentHTML(" "$f")
  echo "$w skrif $(grep -c 'new MutationObserver' "$f") obs $(grep -c requestAnimationFrame "$f") rAF $(grep -c 'setInterval(' "$f") interval $(basename $f)"
done | sort -rn | head -30
```

Það sem er ofarlega hér er *grunur*. Dómur kemur aðeins úr mælingu (1). Pappi með observer sem skrifar
DOM er í lagi ef hann (a) skrifar aðeins þegar ástandið er raunverulega rangt og (b) ber saman við það
sem vafrinn raunverulega skilar (seríalíserað, `isConnected`, `dataset.sig`).

## 3. Lagfæringarreglur (í þessari röð)

1. **Einn eigandi per DOM-svæði.** Tveir pappar mega ekki bæði setja inn og fjarlægja sama hnút. Sá sem
   vill hnútinn burt felur hann með CSS (`display:none !important`) — fjarlægir ekki.
2. **Idempotens er mæld, ekki fullyrt.** Eftir lagfæringu: keyra A aftur — 0 breytingar frá pappanum
   í annarri umferð. Samanburður á SVG/HTML: bera saman við `el.innerHTML` af nýbyggðum hnút, aldrei við
   sniðmátsstrenginn.
3. **Throttle, ekki debounce,** þegar vaktin á að bregðast við á lifandi síðu (síðan er aldrei róleg):
   `if (timer) return; timer = setTimeout(run, Math.max(60, 400 - (Date.now() - last)))`.
4. **Undirskrift** (`el.dataset.sig = …`) á allt sem observer teiknar, og teikna aðeins ef undirskriftin
   breyttist (295 er fyrirmyndin).
5. **Aldrei fjarlægja+setja inn** þegar `style.display`/`hidden`/klasi dugar.
6. **`setInterval` < 1 s:** aðeins ef hann les og ber saman áður en hann skrifar.
7. **Leit sem bíður eftir jákvæðri niðurstöðu** (t.d. „finna titil, leita aftur í hverju tifi þar til hann
   finnst") verður að vita hvar hún finnur ALDREI neitt — annars er hún lykkja án DOM-skrifa, ósýnileg í
   skriftu A. Dæmi 12.10.2026: 409 `finnaTitil` á opnum prófíl, null allan tímann, 54–88 umferðir (Charlize #796).
8. **Útlitslestur í vaktartifi** (`scrollHeight`, `offset*`, `getBoundingClientRect`, `getComputedStyle`
   eftir skrif) þvingar útlit ALLRAR síðunnar við hverja DOM-breytingu. Undirskrift á það sem ræður niðurstöðunni;
   breidd með `ResizeObserver`. Dæmi: 411 `fit`, 19–22 × ~100 ms við eina opnun (Charlize #797).

## 4. Skil

Eins og `villuleit`-skillið: Charlize-færsla per *mynstur* (`--topic kerfi`), einn listi (Verkefnalisti
eða `docs/`), og málsgrein til Agnars: hve mörg staðfest með mælingu, hve mörg grunuð, tölur fyrir/eftir.
Sagt hreint út hvað er óprófað. Sjá Charlize #418 (01/06) og #419 (244) fyrir tvö staðfest dæmi.

## 5. Engin lykkja, en síðan er samt hæg — CPU-prófíll og ógildingar (12.10.2026)

Skrifta A sýnir 0/s í kyrrstöðu en opnunin tekur 10 sek? Þá er sóunin í **lestri**, ekki skrifum, eða í
stílútreikningi vafrans. Mæla með Playwright + CDP á staðbundnu eintaki (óbúntaðir pappar, svo hver skrá sést):

- `scripts/maela-opnun.cjs` — opnar prófíla eins og röð í Ársskoðun gerir (`_openCompanySafe`), bíður
  **kyrrstöðu** (1000 ms án DOM-breytinga OG netkalla — MAELINGAR §1), vistar `cpu-<id>.cpuprofile`, telur
  langar tasks. Skrif hleruð; Node sækir allt utan gámsins (sjá CLAUDE.md, vafrakaflinn 12.10).
- `scripts/greina-cpu.cjs <prófíll>` — leggur innbyggð föll (`querySelectorAll`, `getBoundingClientRect`…)
  á **JS-kallandann** og sýnir hvaða vaktar-fall undir 252-mo-throttle ber tímann. Án þess lítur út fyrir að
  „getBoundingClientRect" sé sökudólgurinn, ekki pappinn sem kallar á það.
- `scripts/greina-lotur.cjs <prófíll> 409-samraeming:finnaTitil 411-thett:fit` — hve OFT fall keyrði og lengd
  hverrar umferðar. Fyrir/eftir-talan sem sannar lagfæringu (0 umferðir = staðfest með hegðun, MAELINGAR §6).
- Trace með ógildingum: `browser.startTracing(page, { categories: ['devtools.timeline',
  'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.invalidationTracking',
  'disabled-by-default-devtools.timeline.stack'] })` → `scripts/greina-ogilding.cjs <trace>` sýnir hvaða
  klasi/eigind/`:has` á hvaða hnút skipulagði ógildingu og hvaða JS-lína gerði breytinguna.
  **Gildra:** stakkurinn á `StyleRecalc`/`UpdateLayoutTree` er staðurinn sem *þvingaði* útreikninginn
  (t.d. `getComputedStyle` í 195 eða 391), ekki uppruninn. Uppruninn er í `ScheduleStyleInvalidationTracking`.

Mælt 12.10.2026 (Center Hótel 80 tæki, Brynja 92, Aðalskoðun 6): eftir 409/411-lagfæringuna stendur eftir
**byggingarlegur** kostnaður — prófíllinn er settur saman af ~30 pöppum á 8–10 sek, hver innsetning kallar á
stílútreikning 2.500–3.200 staka (~100–250 ms), ~25 eldri pappar skanna DOM-ið í hverju tifi (60–300 ms hver),
og opinn prófíll heldur ~18% CPU í kyrrstöðu (tímamælar). Ein samsett teikning (sjá haus 195) er lausnin þar.

## Mælingagildrur úr Beiðnaskóginum 18.09.2026 (skráð 16.10)
- `el.innerHTML !== html` er ALLTAF satt (vafri skilar stöðluðu markup: bil, rgb(), !important) → sjálfkveikjandi MutationObserver-lykkjur (307 ↔ 328, 204 hreyfingar/8 s) sem drápu 271-tvírukkunarvörnina; bera saman við eigin streng Á HNÚTNUM (`el.__html`) og para við hlustara-merki.
- AÐ FÆRA hnút ER breyting: placeSection án skilyrðis endurræsti eigin 500 ms-debounce (7 pappar á #companies-main) → borðar 1,5 s of seint, pappi 265 birtist aldrei; lagað 311/199/361 (1.695→38 ms).
- Mælitækið `Arekstrar.kyrrd()` telur DOM-hreyfingar á óhreyfðri síðu og nefnir staðinn — keyra fyrir og eftir.
- companieslist.js decorate() á fremstu brún mældist 2,7× hægari og var bakkað — mæla, ekki álykta.

## 6. Ræsing, hopp og tvítekin köll — verklag og gildrur (28.12.2026)

Aðferðin er úr opnu skillunum `core-web-vitals` og `performance` (addyosmani/web-quality-skills, MIT): mæla, laga mældan flöskuháls,
mæla aftur við SÖMU skilyrði. Mælarnir standa í `tools/maelingar/` og hlera öll skrif:
- `raesing.cjs <uppruni> <slóð> <merki>` — köld ræsing: siglingar, köll, tvítekningar, CLS, langar tasks. `BORD=a,b,a` opnar borð á eftir.
- `profill-opnun.cjs <port> 192,1612,192 [simi]` — prófílar: hvert hopp með hnút, hve oft spjald er teiknað með ÓBREYTTU innihaldi.
- `thjonn.cjs <rót> <port> <lifandi vefur>` — ber fram smíð af diski en sækir /api á lifandi vefinn. Tvö port = fyrir og eftir hlið við hlið.

| Mynstur | Lagfæring |
|---|---|
| Ein undirskrift yfir öll spjöld: ein breyting teiknar sjö spjöld (500: 19–22 teikningar við opnun, 65–90 % óbreyttar) | Undirskrift per HNÚT: `skrifa(el, html)` ber saman við `el.__h500`, aldrei innerHTML |
| Gögn berast í þrepum og spjaldið vex | „Mundu síðustu hæð“: 500 `haedTaka`, 552, BH `bhPlass`. Fyrsta opnun nokkru sinni á skjánum getur enn hoppað |
| Staðgengill rennur út á FÖSTUM tíma meðan svarið er á leiðinni (8 s) → allt upp og svo niður | Bíða meðan `RestSamnyting.tolur().ifluga > 0`, með hámarki (`bidurEnn`) |
| Tveir pappar sækja sömu röðina með nokkurra sekúndna millibili | Eitt `Map(id → Promise)` í gagnalaginu, 15 s, tæmt við skrif á töflurnar sem sýnin les (449a `stadur`) |
| Service worker sem tekur við í FYRSTA sinn endurhleður síðuna | `controllerchange` endurhleður aðeins ef `navigator.serviceWorker.controller` var til fyrir |

Gildrur: `min-height` á hnút með `display:contents` gerir ekkert · `getBoundingClientRect` er rangt mál fyrir `min-height` þar sem CSS-zoom er á (síminn: 235 í stað 313) — notaðu `offsetHeight` · hnútur sem er teiknaður upp á nýtt missir inline-stíl (settu CSS-breytu á
foreldrið) · undir álagi frá öðrum lotum margfaldast tímar en talningar og CLS halda; berðu tíma aðeins saman mælda til skiptis.

## 7. Útlitslestur fluttur úr opnuninni (28.12.2026)
- `CPU=<mappa> node tools/maelingar/profill-opnun.cjs …` vistar `.cpuprofile`; lesið með `greina-cpu.cjs`. Án `ROD=1` les mælitólið ekki útlit sjálft (áður var það 0,7 s af mælingunni).
- Sami lestur FÆRIST milli pappa: 00 (eldneistar) · 594 · 477 lagaðir → 329 · 467 · 388 tóku við. Laga alla í keðjunni og mæla heildina (langar tasks Σ), ekki hvern pappa.
- Þrjár leiðir sem dugðu: stærð úr `ResizeObserver` í stað `clientWidth/offsetHeight/getBoundingClientRect`; mæling rétt EFTIR málun (rAF → setTimeout 0) þegar ekkert liggur á; minni á hvern forföður (`erfir()` í 313) í stað `closest()` á hvern texta.
- RO-svar sem skrifar stærð á dýpri hnút gefur „ResizeObserver loop“-villu: skrifaðu í næsta ramma, eða aðeins það sem breytir ekki stærð.
