-- 23.12.2026 — BÚIÐ AÐ KEYRA (migration heilleiki_landnr_ur_eign_rodum_20261223).
-- „Landnúmer tengt" í v_heilleiki_kunnaskra_radir sá aðeins skjöl sem höfðu verið OCR-lesin (tegund='skjal', lesid_at) og missti af
-- eign-röðunum (tegund='eign') sem bera sjálft landnúmerið. Nú telja þær líka, paraðar á hreinsuðu heimilisfangi — sömu reglu og
-- 468-bygging-spjald.js og tools/greina-hop.cjs nota (svigar og aukabil burt).
--   · landnr_tengt         … OR eign-röð með landnr á heimilisfanginu
--   · byggingarupplysingar … OR eign-röð sem ber raunveruleg gildi (m², byggingarár eða brunavarnir) — tóm uppfletting telur EKKI
alter table public.fasteign_greining
  add column if not exists adr text generated always as (gogn ->> 'adr') stored,
  add column if not exists med_tolum boolean generated always as (
    (gogn -> 'bygg' ->> 'm2') is not null
    or (gogn -> 'bygg' ->> 'byggingarar') is not null
    or coalesce(jsonb_typeof(gogn -> 'bygg' -> 'brunavarnir') = 'object' and (gogn -> 'bygg' -> 'brunavarnir') <> '{}'::jsonb, false)
  ) stored;
create index if not exists fasteign_greining_eign_adr on public.fasteign_greining (adr) where tegund = 'eign';

-- Í sýninni bættist við (annað óbreytt frá 2026-12-14_v_heilleiki_kunnaskra_radir.sql):
--   base: btrim(regexp_replace(regexp_replace(coalesce(f.heimilisfang,''),'\s*\([^)]*\)\s*',' ','g'),'\s+',' ','g')) as adr
--   eig as (select adr, bool_or(coalesce(med_tolum,false)) as med_tolum from fasteign_greining
--            where tegund='eign' and landnr is not null and coalesce(adr,'') <> '' group by adr)
--   … left join eig on eig.adr = b.adr
--   landnr_tengt: … or eig.adr is not null · byggingarupplysingar: … or coalesce(eig.med_tolum,false)

-- Nöfn og heimilisföng allra kúnna voru læsileg með opinbera lyklinum; aðeins /api/kerfisyfirlit (þjónslykill) les sýnirnar.
revoke all on public.v_heilleiki_kunnaskra_radir, public.v_heilleiki_kunnaskra from anon;
