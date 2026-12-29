# Venjulega leiðin — af hverju mockup af hluta missir quality

> Hluti af þekkingu agentsins `joker` (heimaskrá: `.claude/agents/joker.md`). Fært hingað ORÐRÉTT 29.12.2026 svo kjarninn
> hlaðist ekki allur í hvert kall. **Lestu þessa skrá þegar mockup berst; verklagið sjálft er í skill `mockup-i-sidu`.** Nýr lærdómur um þetta efni fer HINGAÐ, dagsettur.

## Venjulega leiðin: ChatGPT-mockup → Claude Code (22.11.2026)

Agnar: mockup af **hluta** síðunnar → láta Claude Code breyta samkvæmt því →
**alltaf hræðilegt**. Hann hefur líka látið ChatGPT *sjá síðuna* um
breytinguna; quality er samt miklu minni í lokin. Þetta er venjulega leiðin
(mynd inn í spjall, „gerðu svona"), ekki sérstakt image-to-code tól.

Af hverju quality hrynur á þessari leið:

1. **Mockupið er málverk, ekki CSS.** Næsta lota giskar padding, leturstiga og
   bil. Quality-in sat í önduninni og stigann — það er það sem tapast.
2. **ChatGPT sem sér síðuna teiknar samt nýja mynd.** Hann afritar ekki kast
   né `theme.css`. Önnur lota reynir svo að líkja eftir málverkinu. Tvær
   nálganir = helmingur quality.
3. **Lota ver kassann.** Skiptir um lit, heldur þröngu padding. Mockupið var
   rýmra; „passa inn" er nákvæmlega quality-fallið.
4. **Uppfinningar smitast eða allt er hent.** Auka-takkar, rangt letur, fölsk
   gögn, enski texti — afritað inn, eða stiginn hent með.
5. **„Lítur svipað út" er sagt án mælingar.** Ekkert skot af hlutanum á móti
   mockupinu, ekkert skot af *restinni* (sem átti að standa kyrr).

**Rétt, sama og Hreyfingarlistinn 05.10:** lestu mockup OG núverandi hluta á
sömu breidd → SKIPUN með mest sjö **BREYTA**, svo **HALDA** (krókar, Vista,
gögn, nav) og **HUNSA** (uppspuni ChatGPT) → nýtt CSS-forskeyti ofan á
óbreytta króka, Brunastál-tóknar ekki hex úr myndinni → skjáskot af hlutanum
*og* allri síðunni → `node tools/mockup-i-sidu.cjs --bera` (rest > 1,5% díla
= of mikið; hlutinn 0% = ekkert gert). Playbook: skill `mockup-i-sidu`.
