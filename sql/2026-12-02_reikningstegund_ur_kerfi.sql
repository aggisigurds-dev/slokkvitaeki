-- Reikningstegund fylgir þjónustunni sem reikningurinn var gerður úr (02.12.2026)
--
-- 02.12.2026 fengu vinnuform vatnsúðakerfis (539) og stigleiðslu (543) spjaldið „Skýrsla og reikningur" (546), sem býr til
-- reikningsdrög í `solur` með `source` = kóði þjónustunnar ('vatnsudakerfi' / 'stigleidsla'). Gikkurinn set_vidskiptategund
-- þekkti aðeins 'slokkvikerfi', 'brunakerfi' og 'uttekt' sem source og las aðrar sölur úr línunum — stigleiðslureikningur með
-- „Akstur" og „Skýrslugerð" hefði þá orðið 'uttekt' og grænmálað slökkvitækjaárið á staðnum.
--
-- 1) kerfi.vidskiptategund fyrir stigleiðslu = 'stigleidsla' (var tómt). Úðakerfi bar þegar 'vatnsudakerfi'.
-- 2) set_vidskiptategund: sé `source` reikningstegund einhvers kerfis í töflunni `kerfi`, verður hún vidskiptategund sölunnar.
--    Næsta þjónustutegund þarf því aðeins röð í `kerfi` (GAGNALIKAN R3), enga breytingu á gikknum.
-- 3) auto_pair_customer_document: stigleiðslureikningur parast aldrei sem slökkvitækjaúttekt né brunakerfi (sama regla og
--    úðakerfi, sql/2026-11-28_vatnsudakerfi_grunnur.sql).
-- 4) stadur_atburdir_kerfi_merkja + v_thjonusta_stada + v_stadur_stada: stigleiðslusala telst á kerfið 'stigleidsla', ekki
--    á slökkvitækin.
--
-- Engin eldri röð breytist: engin sala bar source 'vatnsudakerfi' né 'stigleidsla' og engin vidskiptategund 'stigleidsla'
-- (mælt 02.12.2026 fyrir keyrslu). Hver breyting er textaskipti; finnist textinn ekki stöðvast keyrslan.

update kerfi set vidskiptategund = 'stigleidsla' where kodi = 'stigleidsla' and coalesce(vidskiptategund, '') = '';

do $$
declare d text; n text;
begin
  -- 2) set_vidskiptategund
  d := pg_get_functiondef('public.set_vidskiptategund'::regproc);
  n := replace(d,
    $a$  elsif new.source = 'uttekt' then
    new.vidskiptategund := 'uttekt';
  else$a$,
    $a$  elsif new.source = 'uttekt' then
    new.vidskiptategund := 'uttekt';
  elsif new.source is not null and exists (select 1 from kerfi k where k.vidskiptategund = new.source) then
    new.vidskiptategund := new.source;
  else$a$);
  if n = d then raise exception 'set_vidskiptategund: uttekt-greinin fannst ekki — engu breytt'; end if;
  execute n;

  -- 3) auto_pair_customer_document
  d := pg_get_functiondef('public.auto_pair_customer_document'::regproc);
  n := replace(d,
    $a$  if new.doc_type = 'reikningur' and v_teg in ('bud','slokkvikerfi','vatnsudakerfi') then$a$,
    $a$  if new.doc_type = 'reikningur' and v_teg in ('bud','slokkvikerfi','vatnsudakerfi','stigleidsla') then$a$);
  if n = d then raise exception 'auto_pair: snemm-skilin fundust ekki — engu breytt'; end if;
  d := n;
  n := replace(d,
    $a$and v_teg in ('bud','brunakerfi','uttekt','slokkvikerfi','vatnsudakerfi') then$a$,
    $a$and v_teg in ('bud','brunakerfi','uttekt','slokkvikerfi','vatnsudakerfi','stigleidsla') then$a$);
  if n = d then raise exception 'auto_pair: losunar-skilyrðið fannst ekki — engu breytt'; end if;
  d := n;
  n := replace(d,
    $a$(p.service_type = 'uttekt'     and v_teg in ('bud','brunakerfi','slokkvikerfi','vatnsudakerfi'))$a$,
    $a$(p.service_type = 'uttekt'     and v_teg in ('bud','brunakerfi','slokkvikerfi','vatnsudakerfi','stigleidsla'))$a$);
  if n = d then raise exception 'auto_pair: úttektarpar-losunin fannst ekki — engu breytt'; end if;
  d := n;
  n := replace(d,
    $a$(p.service_type = 'brunakerfi' and v_teg in ('bud','uttekt','vatnsudakerfi'))$a$,
    $a$(p.service_type = 'brunakerfi' and v_teg in ('bud','uttekt','vatnsudakerfi','stigleidsla'))$a$);
  if n = d then raise exception 'auto_pair: brunakerfispar-losunin fannst ekki — engu breytt'; end if;
  execute n;

  -- 4a) stadur_atburdir_kerfi_merkja
  d := pg_get_functiondef('public.stadur_atburdir_kerfi_merkja'::regproc);
  n := replace(d,
    $a$when 'vatnsudakerfi' then 'vatnsudakerfi' when 'slokkvikerfi'$a$,
    $a$when 'vatnsudakerfi' then 'vatnsudakerfi' when 'stigleidsla' then 'stigleidsla' when 'slokkvikerfi'$a$);
  if n = d then raise exception 'kerfi_merkja: case-greinin fannst ekki — engu breytt'; end if;
  d := n;
  n := replace(d,
    $a$gogn->>'vidskiptategund' in ('brunakerfi','vatnsudakerfi','slokkvikerfi') and kerfi = 'slokkvitaeki'$a$,
    $a$gogn->>'vidskiptategund' in ('brunakerfi','vatnsudakerfi','stigleidsla','slokkvikerfi') and kerfi = 'slokkvitaeki'$a$);
  if n = d then raise exception 'kerfi_merkja: in-listinn fannst ekki — engu breytt'; end if;
  execute n;

  -- 4b) v_thjonusta_stada: stigleiðslusala telst sem reikningur þjónustunnar
  d := pg_get_viewdef('public.v_thjonusta_stada'::regclass, true);
  n := replace(d,
    $a$ARRAY['uttekt'::text, 'brunakerfi'::text, 'vatnsudakerfi'::text, 'slokkvikerfi'::text]$a$,
    $a$ARRAY['uttekt'::text, 'brunakerfi'::text, 'vatnsudakerfi'::text, 'stigleidsla'::text, 'slokkvikerfi'::text]$a$);
  if n = d then raise exception 'v_thjonusta_stada: tegundalistinn fannst ekki — engu breytt'; end if;
  execute 'create or replace view public.v_thjonusta_stada as ' || n;

  -- 4c) v_stadur_stada: stigleiðslureikningur er ekki slökkvitækjareikningur staðarins
  d := pg_get_viewdef('public.v_stadur_stada'::regclass, true);
  n := replace(d,
    $a$<> ALL (ARRAY['brunakerfi'::text, 'vatnsudakerfi'::text])$a$,
    $a$<> ALL (ARRAY['brunakerfi'::text, 'vatnsudakerfi'::text, 'stigleidsla'::text])$a$);
  if n = d then raise exception 'v_stadur_stada: undanþágulistinn fannst ekki — engu breytt'; end if;
  execute 'create or replace view public.v_stadur_stada as ' || n;
end $$;

-- Sannreyning eftir keyrslu:
--   select pg_get_functiondef('public.set_vidskiptategund'::regproc) ~ 'from kerfi k';              -- true
--   select pg_get_functiondef('public.auto_pair_customer_document'::regproc) ~ 'stigleidsla';       -- true
--   select pg_get_viewdef('public.v_stadur_stada'::regclass) ~ 'stigleidsla';                       -- true

-- 5) v_solur_uttektarreikningar (lesið af „Allir viðskiptavinir", 157): úðakerfis- og stigleiðslureikningur með „Akstur" eða
--    „Skýrslugerð" telst ekki slökkvitækjaúttekt. Ein eldri röð (vatnsudakerfi) fór úr sýninni; sama félag átti þrjá aðra
--    reikninga sama ár, svo ekkert breyttist á skjá (mælt 02.12.2026). Keyrt sem migration
--    `uttektarreikningar_an_udakerfis_og_stigleidslu`.
do $$
declare d text; n text;
begin
  d := pg_get_viewdef('public.v_solur_uttektarreikningar'::regclass, true);
  if d ~ 'stigleidsla' then return; end if;   -- þegar keyrt
  n := replace(d,
    $a$WHERE status = 'final'::text AND (vidskiptategund = 'uttekt'::text OR$a$,
    $a$WHERE status = 'final'::text AND COALESCE(vidskiptategund, ''::text) <> ALL (ARRAY['vatnsudakerfi'::text, 'stigleidsla'::text]) AND (vidskiptategund = 'uttekt'::text OR$a$);
  if n = d then raise exception 'v_solur_uttektarreikningar: WHERE-setningin fannst ekki — engu breytt'; end if;
  execute 'create or replace view public.v_solur_uttektarreikningar as ' || n;
end $$;

-- uttekt_reikningur_facts (les v_uttekt_ar, 187): engin kveikja og ekkert fall skrifar í töfluna; hún er fyllt handvirkt úr
-- lesnum reikningum (síðast 07.09.2026). Sala úr 546 lendir því ekki þar.
