-- ============================================================================
-- TÆKI ER ALLTAF Á STAÐ — uttaeki.fyrirtaeki_id má aldrei vera tómt
-- (Verkefnalisti f4cc5521: „26 ótengd tæki og NOT NULL á uttaeki.fyrirtaeki_id")
--
-- MÆLT 27.12.2026: 0 af 7.081 tæki án staðar, en dálkurinn mátti enn vera tómur. Sex skráningarleiðir senda ekki
--   fyrirtaeki_id (sala, móttaka, vertíð, geymsla ×2, handvirk viðbót). Þær hafa ekki verið notaðar síðan í júní,
--   en NOT NULL eitt og sér hefði stöðvað vistun í þeim öllum, og það má aldrei (ALLTAF LEYFA VISTUN).
--
-- LAUSNIN: grunnurinn finnur staðinn sjálfur áður en röðin fer inn, aðeins þegar EINN kemur til greina:
--   1. sami viðskiptavinur (customer_base_id) og sama nafn  2. viðskiptavinurinn á einn stað
--   3. enginn viðskiptavinur fylgdi en nafnið á einn stað
--   Annars fer tækið á „Staðgreitt" (999999-9999, okkar regla um lausasölu). Komu fleiri en einn staður til greina
--   er það skráð í villuskrána (app_problems, 'taeki_stadur_oviss') svo hægt sé að færa tækið á réttan stað.
--   Nafnið í `client` er aldrei snert.
--
-- AFTURKÖLLUN
--   alter table public.uttaeki alter column fyrirtaeki_id drop not null;
--   drop trigger if exists a_uttaeki_stadur on public.uttaeki;  drop function if exists public.uttaeki_finna_stad();
-- ============================================================================

set lock_timeout = '4s';

create or replace function public.uttaeki_finna_stad()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  ids bigint[];
  nafn_k text := nullif(lower(btrim(new.client)), '');
  ovist boolean := false;
begin
  if new.customer_base_id is not null then
    select array_agg(id) into ids from fyrirtaeki
     where customer_base_id = new.customer_base_id and deleted_at is null;
    if cardinality(ids) > 1 then
      ovist := true;
      select array_agg(id) into ids from fyrirtaeki
       where id = any(ids) and lower(btrim(nafn)) = nafn_k;
    end if;
  elsif nafn_k is not null then
    select array_agg(id) into ids from fyrirtaeki
     where lower(btrim(nafn)) = nafn_k and deleted_at is null;
    ovist := coalesce(cardinality(ids), 0) > 1;
  end if;

  if cardinality(ids) = 1 then
    new.fyrirtaeki_id := ids[1];
    return new;
  end if;

  select id into new.fyrirtaeki_id from fyrirtaeki
   where kennitala = '999999-9999' and deleted_at is null order by id limit 1;

  if ovist then
    begin
      insert into app_problems (source_app, kind, severity, detail, fingerprint)
      values ('slokkvitaeki', 'taeki_stadur_oviss', 'warning',
              'Tæki ' || coalesce(new.serial, '?') || ' (' || coalesce(new.client, 'nafn vantar') ||
              ') fór á Staðgreitt: viðskiptavinurinn á fleiri en einn stað. Færðu það á réttan stað.',
              'taeki_stadur_oviss:' || coalesce(new.serial, '?'));
    exception when others then null;   -- skráningin á tækinu má ekki falla á villuskránni
    end;
  end if;
  return new;
end
$function$;

drop trigger if exists a_uttaeki_stadur on public.uttaeki;
create trigger a_uttaeki_stadur before insert on public.uttaeki
  for each row when (new.fyrirtaeki_id is null) execute function public.uttaeki_finna_stad();

alter table public.uttaeki alter column fyrirtaeki_id set not null;
