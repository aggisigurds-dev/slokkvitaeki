# Tengja hæðir á teikningar í magni (mánaðarlotan)

Notaðu þegar mörg félög (t.d. allur skoðunarmánuðurinn) eiga að fá grunnmyndir á prófílinn í einu. Fyrir eitt hús:
`teikning-i-profil.md`.

## Aðferðin (keyrð 10.12.2026 á desember-félögunum)
1. Myntaðu lotukökuna (uid 10) og hafðu hana aðeins í umhverfisbreytu; skrifaðu hana aldrei í skrá.
2. Fyrir hvert félag: heimilisfang → landnúmer (`/.netlify/functions/landnr?leit=…`) og **nákvæm** samsvörun götu og
   húsnúmers. Bókstafs-húsnúmer (2c, 2e) telja.
3. `teikn-listi` með landnúmeri. Utan Reykjavíkur þarf sveitarfélagsnúmer map.is (`svf`) eftir póstnúmeri og stundum
   `heitinr`.
4. Velja aðaluppdrætti með grunnmynd: eitt blað á hæð, nýjast og sértækast; samsett blöð fylla göt. Heil blöð, enginn
   skurður (skurður er handverk í TurboPaint).
5. Skrifa SQL í skrá (þurrkeyrsla), lesa það yfir og keyra svo. Aðeins nýjar raðir þar sem engar voru.

## Reglur
- Tengja aldrei rangt hús. Óvíst eða ófundið landnúmer er merkt ÓVÍST og ekkert skrifað.
- Vanti húsnúmer í Staðfangaskrá er fangið ekki þar með rangt: sannreyndu á annan hátt áður en því er breytt.
- `geo.fasteignaskra.is` hefur verið niðri (10.12.2026) þótt teikningasöfnin svari: þá bíður verkið, giskaðu ekki.

Skrifturnar `tengja-haedir-des-rest.mjs` og `tengja-haedir-maps.mjs` liggja í vinnuskjalamöppu skrifstofuvélarinnar
(ekki í repóinu: þær bera lista yfir heimilisföng viðskiptavina).
