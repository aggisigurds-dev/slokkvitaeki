# Villumynstur — það sem hefur raunverulega bilað hér

Lifandi listi. Hver lína er villa sem fannst og var löguð; leitaðu að systkinum hennar. Bættu við þegar ný finnst, eyddu aldrei línu.

## Þögul varaleið og gleypt villa

| Einkenni | Hvar leitað | Rétt leið |
|---|---|---|
| Hraða leiðin virkaði aldrei og hæga varaleiðin tók við þegjandi: svar API lesið með röngu reitaheiti (Storage `list-v2` skilar `name`, ekki `key`) | `catch (_) {}`, `|| []` á eftir lestri á svari | Prófa á raunverulegu svari; skrá „hæg leið" í keyrsluskrána |
| Kveikja gleypir villu í `raise warning` og endurmetur aldrei neitt (`thjb_krokur`, 30.12.2026) | `exception when others` í `pg_proc`, viðvaranir í postgres-skránum | Lesa viðvaranir, ekki aðeins villur |
| `left join … on x ~ '^email:\d+$' and id = substring(x)::bigint` fellur á öðrum tilvísunum: Postgres lofar ekki röð skilyrða | `::bigint`, `::int`, `::date` á eftir mynstursíu | `case when x ~ '…' then …::bigint end` |
| Dálkur í `select` er ekki til: PostgREST svarar 400 og fallið skilar tómu (`uttaeki.nafn`, 30.12.2026) | `select:`/`.select(` borið saman við `information_schema.columns` | Laga dálkinn og keyra ALLAR fyrirspurnir skrárinnar, ekki aðeins þessa |
| Tímasett verk fellur bara suma daga: `insert` með einkvæman lykil sem ræðst af tölu (`stadur_osamraemi_maela`) | `insert into` án `on conflict` í föllum sem cron kallar | `on conflict … do update` |

## Viðmót

| Einkenni | Hvar leitað | Rétt leið |
|---|---|---|
| Flipi alltaf auður: teiknifall skilar HTML-streng sem enginn notar (hub-ið les ekki skilagildi `render…`) | `return '<` og `` return ` `` í `hub/render*.js` | Skrifa í `$view.innerHTML`; prófið `test/flipar-teikna.test.js` |
| Síða virkar af smelli en hangir á „Sæki…" eftir endurhleðslu | sópurinn með `KALT=1` | Bíða eftir innskráningu og einingum áður en sótt er |
| „✓ Vistað" þótt skrifið brást: supabase-js kastar aldrei | `await sb.from(…).insert/update` án þess að `.error` sé lesið | Lesa `.error`, sýna villu, draga bjartsýna breytingu til baka (skill `heidarlegt-vidmot`) |
| Eldra svar yfirskrifar nýrra þegar skipt er um félag eða síðu | `await` og svo `innerHTML =` án athugunar á því hvað er opið | Bera saman auðkenni eftir `await` |
| Listi hoppar eða fókus hverfur | `rot.innerHTML =` án `Stodugt.vernda` | `js/patches/388-stodugt-vidmot.js` |

## Gögn og álag

| Einkenni | Hvar leitað | Rétt leið |
|---|---|---|
| Tala frýs í 1000 | lestur án `limit`/`range` á stórri töflu | Síðuskipting með einkvæmri röðun |
| Fyrirspurn verður hæg með tímanum | `pg_stat_statements` eftir heildartíma | Vísir sem passar við síu OG röðun; mæla fyrir og eftir |
| Allt hægt á sama tíma | mörg tímasett verk ofan í hvert annað | `kerfisheilsa`; dreifa tímunum |
| Opin drög hverfa 1. janúar og autt blað kemur í staðinn (553/273, 30.12.2026) | `.eq('year', …)`, `.eq('ar', …)`, `=== new Date().getFullYear()` á drög eða „í vinnslu" | Ólokið verk heldur ÁRI SÍNU: 90 daga reglan í 553 (`fyrraTimabil`, `ungDrog`), `Ar.iVinnslu`, `hafidAr` í 476/368 |
| Opinn flipi skráir á gamla árið eftir áramót | `const curYear = new Date().getFullYear()` efst í pappa | Fall eða `get`; 293 býður endurhleðslu þegar árið breytist |
| Tilbúin röð með gerviauðkenni þegar skráning fellur (`addUnit`, QR prentaðist samt) | `res.data \|\| {` | Skila `null` og stöðva kallarann |
| Skjal A vistast undir auðkenni B þegar skipt er um skjal (TurboPaint, 30.12.2026) | núverandi-auðkenni fært áður en nýja efnið er komið, bið á vistun | Efnið á sér eiganda; vista aldrei nema eigandi og auðkenni passi |
| Áramót: listi ártala endar, „síðasti mánuður" í janúar | `2026`, `getMonth()` án ársskipta | `js/is-snid.js` (`Ar.nu()`, `Ar.sidustu(n)`) |

## Sýnist villa en er það ekki

- `teikn-spegill` fær 400 og grunnurinn skráir „duplicate key idx_objects_current_version": blaðið er þegar til. Viljandi.
- `brunakerfi-teikn/<id>/listi.json` 400: staðurinn á enga teikningu. Eðlilegt.
- 404 á `app-state?key=…` og 406 á einni röð: röðin er ekki til. Eðlilegt.
- `cowork_js_patches` 401: gamalt innskot í stillingum Netlify, taflan er lokuð viljandi og raðirnar óvirkar. Skaðlaust.
- `/_vercel/insights/script.js` 404: heimsóknatalning Vercel er ekki virkjuð. Skaðlaust.
- 401 frá `node` á mörgum töflum á sömu sekúndu: tól eða vörður keyrður án innskráningar, ekki notandi.
- „permission denied" í vafraprófi þar sem kökuna vantaði.
- Síða hrynur í sópnum en ekki hjá notanda: lestrar-RPC fékk gervisvar `[]`. Sjá skref 3 í SKILL.md.
- `payday_xml_hafnad`: viðskiptavinur tekur ekki við rafrænum reikningi; reikningurinn fór í pósti. Eðlilegt.
