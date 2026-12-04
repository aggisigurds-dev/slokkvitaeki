-- app_problems: dagsþak á hvert fingrafar (04.12.2026).
--
-- TILEFNI: 15.348 raðir `vidbot_uppfaersla_brast` („permission denied for table solur") frá 23.11. Tveir vafraflipar á
-- gömlum útgáfum (opnir síðan RLS-lokunina) endurkalla fyrirspurn á 5 s fresti og skrá villuna í hvert sinn sem 60 s
-- þröskuldurinn í 309-problem-registry.js leyfir — um 1.440 raðir á dag á flipa. Lagfæringin í 488 (a9900a6f, 30.11)
-- nær aðeins til flipa sem endurhlaðast, og þessir gera það ekki. Merkið drukknaði: frá 23.11 komu aðeins 85 raðir
-- frá öðru en þessum tveimur flipum.
--
-- REGLAN: sama fingrafar skráist mest 50 sinnum á 24 klst. Röð umfram það fellur hljóðlaust niður (kveikjan skilar
-- NULL, svo vafrinn fær enga villu). Raunveruleg útbreidd villa sést samt — 50 raðir á dag eru skýrt merki.
-- Engu er eytt; eldri raðir standa.
--
-- AFTURKÖLLUN:
--   drop trigger if exists app_problems_thak on public.app_problems;
--   drop function if exists public.app_problems_thak();
--   drop index if exists public.app_problems_fp_ts_idx;

create index if not exists app_problems_fp_ts_idx on public.app_problems (fingerprint, ts desc);

create or replace function public.app_problems_thak()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  if new.fingerprint is null then
    return new;
  end if;
  select count(*) into n from (
    select 1 from public.app_problems
     where fingerprint = new.fingerprint
       and ts > now() - interval '24 hours'
     limit 50
  ) s;
  if n >= 50 then
    return null;
  end if;
  return new;
end;
$$;

revoke all on function public.app_problems_thak() from public, anon, authenticated;

drop trigger if exists app_problems_thak on public.app_problems;
create trigger app_problems_thak
  before insert on public.app_problems
  for each row execute function public.app_problems_thak();
