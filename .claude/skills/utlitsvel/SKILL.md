---
name: utlitsvel
description: Útlitsvélin — Agnar breytir útliti með því að DRAGA TIL á striga og Claude setur aðeins þær breytingar í kóðann. Lifandi síða er fönguð í lausa ramma (hver kassi, texti og tákn sér), sett á Design-strigann „Útlitsvinnustofa“, Agnar dregur, breytir stærð, lit og letri, og breytingarnar koma til baka sem listi á slóðir stakanna í appinu. Notaðu þegar Agnar vill breyta útliti sjónrænt, segist hafa breytt einhverju á striganum, biður um skyndimynd af síðu til að leika sér með, eða þegar þú vilt leggja til útlitsbreytingu sem hann getur skoðað og lagað áður en kóða er breytt. Aldrei endurbyggja síðu eftir mockupi. Kveikjuorð: útlitsvél, útlitsvinnustofa, skyndimynd af síðu, snapshot, draga til, drag boxes, færa kassa, breyta á striganum, ég breytti á striganum, ramma inn, frame everything, mockup til baka í kóða, Claude Design sneri síðunni við.
---

# Útlitsvél

Agnar 10.12.2026: „you first analyse the snapshot, frame everything in, and then I can drag boxes around, adjust the
sizes, change fonts color, and then you would make the code changes according to that mockup."

Allt vinnulagið er í **`docs/UTLITSVEL.md`** (slokkvitaeki). Lestu það áður en þú byrjar. Í stuttu máli:

1. **Fanga** lifandi síðu: `js/utlitsvel/fanga.js` í vafranum → rammatré (JSON á disk, ekki í samtalið).
2. **Smíða** strigaskrá og grunnlínu: `node tools/utlitsvel/smida.cjs …`, sannreyna eftirmyndina innan 1 px, birta á
   strigann <https://claude.ai/artifact/31VZHtiP4mizYGUtLNAbQc> (síðan Útlitsvinnustofa).
3. **Agnar breytir** á striganum.
4. **Lesa** breytingarnar: `node tools/utlitsvel/bera-saman.cjs --grunnur … --nu …` → listi.
5. **Framkvæma aðeins listann**, og sanna með `--fanga` að ekkert annað hreyfðist.

**Agnar getur gert skref 1–3 sjálfur** í Útlitsvinnustofunni: <https://slokkvitaeki.netlify.app/utlitsvinnustofa.html>
(og sama slóð á brunaholf.netlify.app). Hann frystir síðu eða límir skjámynd, dregur til og ýtir á „Afrita fyrir
Claude". Komi hann með lista sem byrjar á „ÚTLITSVERK úr Útlitsvinnustofunni": það ER breytingalistinn úr skrefi 4.
Fangaðu sömu síðu sjálf sem grunnlínu, framkvæmdu aðeins línurnar og sannaðu með `--fanga`. Sé listinn úr skjámynd
vísar hann í hnit á myndinni: finndu fyrst stakið í kóðanum.

Úr brunaholf eða kjarna: `node ../slokkvitaeki/tools/utlitsvel/…`. Fangið virkar á hvaða síðu sem er.

Þrennt sem má ekki: endurbyggja síðu eftir mockupi · setja skyndimynd eða grunnlínu í repó (kúnnagögn, repóin eru
opinber) · bæta eigin hugmyndum inn í skyndimynd Agnars (tillaga er sér artboard við hliðina).
