-- Vörumyndirnar úr töflunni (16.12.2026, verk 708f5b69): vorur.mynd fær slóð í stað data:-slóðar.
--
-- KEYRIST EFTIR BIRTINGU á lagfæringunni í js/pos.js (vidmot-breytt → vörulistinn teiknaður aftur). Án hennar vantaði
-- 4 flísar á Söluborðið í tæki án skyndiminnis þegar vörusóknin varð hröð. Skiptin voru prófuð 16.12. og tekin til baka.
--
-- ÞEGAR TIL Í GRUNNINUM (16.12.2026): myndirnar 119 eru komnar í opna bucketið vefverslun/upp/2026-12/ (91 einstök,
-- MD5 sannreynt við afritið), upprunagildin í innri.afrit_20261216_vorur_mynd og vörpunin í innri.vorumyndir_slod_20261216.
-- Tvær SVG-táknmyndir (um 300 bæti) standa óbreyttar.
--
-- Áhrif: vorur.mynd fer úr ~3,9 MB í ~13 KB. Vefverslunin og nýi vefurinn taka slóðirnar (42 af 42 mældar 16.12.);
-- nýi vefurinn sækir þá myndirnar í fullri stærð þar til vefur/verslun/gogn.js er endurnýjað (fingrafarið breytist).

-- 1) Skipta. Aðeins þar sem myndin er enn sú sem var afrituð (hafi einhver skipt um mynd síðan stendur hans mynd).
update public.vorur v
set mynd = s.url
from innri.vorumyndir_slod_20261216 s
join innri.afrit_20261216_vorur_mynd a on a.id = s.id
where v.id = s.id and v.mynd = a.mynd;

-- 2) Sannreyna: 119 slóðir, ekkert annað breytt.
-- select count(*) filter (where v.mynd = s.url) as i_geymslu, count(*) as alls
-- from innri.vorumyndir_slod_20261216 s join public.vorur v on v.id = s.id;

-- Bakfærsla (skilar upprunagildunum nákvæmlega):
-- update public.vorur v set mynd = a.mynd
-- from innri.vorumyndir_slod_20261216 s join innri.afrit_20261216_vorur_mynd a on a.id = s.id
-- where v.id = s.id and v.mynd = s.url;
