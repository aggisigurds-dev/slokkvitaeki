-- Dagbók 13 (30.12.2026): „Ókláruð" verður virkur listi. Stjórnandi getur tekið atriði af honum (með ástæðu) og sett
-- það aftur. Ekkert er snert í töflunum sjálfum (solur, verkbeidnir, tilbod …): atriðið hverfur aðeins af listanum.
--
-- dagbok_oklarad() er ÓBREYTT (reglurnar sex). Síðan les dagbok_oklarad_virkt(), sem sleppir því sem var tekið af lista.
-- Sá sem breytir reglum heldur áfram að skrifa dagbok_oklarad(); nýr lesari á að lesa dagbok_oklarad_virkt().

create table if not exists public.dagbok_oklarad_afgreitt (
  id             bigserial primary key,
  regla          text not null,
  tafla          text not null,
  rod_id         text not null,
  lysing         text,
  felag_nafn     text,
  astaeda        text,
  notandi_id     integer,
  notandi_nafn   text,
  ts             timestamptz not null default now(),
  afturkallad_at timestamptz,
  afturkallad_af text
);
create unique index if not exists dagbok_oklarad_afgreitt_virk
  on public.dagbok_oklarad_afgreitt (regla, tafla, rod_id) where afturkallad_at is null;

alter table public.dagbok_oklarad_afgreitt enable row level security;
revoke all on public.dagbok_oklarad_afgreitt from anon, authenticated;
grant select on public.dagbok_oklarad_afgreitt to authenticated;
drop policy if exists dagbok_oklarad_afgreitt_admin_les on public.dagbok_oklarad_afgreitt;
create policy dagbok_oklarad_afgreitt_admin_les on public.dagbok_oklarad_afgreitt
  for select to authenticated using ((auth.jwt() ->> 'rola') = 'Admin');
-- Engin INSERT/UPDATE-regla: skrif fara aðeins um föllin tvö hér að neðan.

create or replace function public.dagbok_oklarad_virkt()
 returns table(regla text, heiti text, tafla text, rod_id text, fyrirtaeki_id bigint, felag_nafn text, lysing text, dagar integer, sidan timestamp with time zone)
 language sql stable security definer set search_path to 'public'
as $function$
  select o.regla, o.heiti, o.tafla, o.rod_id, o.fyrirtaeki_id, o.felag_nafn, o.lysing, o.dagar, o.sidan
  from public.dagbok_oklarad() o
  where not exists (select 1 from public.dagbok_oklarad_afgreitt a
                     where a.regla = o.regla and a.tafla = o.tafla and a.rod_id = o.rod_id and a.afturkallad_at is null)
  order by o.dagar desc;
$function$;

create or replace function public.dagbok_oklarad_afgreida(p_regla text, p_tafla text, p_rod_id text, p_astaeda text default null)
 returns bigint
 language plpgsql security definer set search_path to 'public'
as $function$
declare h record; o record; v_id bigint; v_ast text := nullif(btrim(coalesce(p_astaeda, '')), '');
begin
  if coalesce(auth.jwt() ->> 'rola', '') <> 'Admin' then
    raise exception 'Aðeins stjórnandi má taka atriði af listanum' using errcode = '42501';
  end if;
  select a.id into v_id from public.dagbok_oklarad_afgreitt a
   where a.regla = p_regla and a.tafla = p_tafla and a.rod_id = p_rod_id and a.afturkallad_at is null;
  if v_id is not null then return v_id; end if;
  select x.* into o from public.dagbok_oklarad() x where x.regla = p_regla and x.tafla = p_tafla and x.rod_id = p_rod_id limit 1;
  if not found then
    raise exception 'Atriðið er ekki lengur á listanum' using errcode = 'P0002';
  end if;
  select * into h from public.dagbok_hver();
  insert into public.dagbok_oklarad_afgreitt (regla, tafla, rod_id, lysing, felag_nafn, astaeda, notandi_id, notandi_nafn)
  values (p_regla, p_tafla, p_rod_id, o.lysing, o.felag_nafn, v_ast, h.o_id, h.o_nafn)
  returning id into v_id;
  perform public.dagbok_skra('i_vinnslu', 'tekid_af_lista', p_tafla, p_rod_id, o.fyrirtaeki_id, o.felag_nafn,
    'Tekið af „Ókláruð“: ' || o.lysing || coalesce(' — ástæða: ' || v_ast, ''));
  return v_id;
end $function$;

create or replace function public.dagbok_oklarad_setja_aftur(p_id bigint)
 returns boolean
 language plpgsql security definer set search_path to 'public'
as $function$
declare h record; r record;
begin
  if coalesce(auth.jwt() ->> 'rola', '') <> 'Admin' then
    raise exception 'Aðeins stjórnandi má setja atriði aftur á listann' using errcode = '42501';
  end if;
  select * into h from public.dagbok_hver();
  update public.dagbok_oklarad_afgreitt a set afturkallad_at = now(), afturkallad_af = h.o_nafn
   where a.id = p_id and a.afturkallad_at is null
   returning a.tafla, a.rod_id, a.felag_nafn, a.lysing into r;
  if not found then return false; end if;
  perform public.dagbok_skra('i_vinnslu', 'sett_aftur_a_lista', r.tafla, r.rod_id, null, r.felag_nafn,
    'Sett aftur á „Ókláruð“: ' || coalesce(r.lysing, ''));
  return true;
end $function$;

revoke all on function public.dagbok_oklarad_virkt() from public, anon;
revoke all on function public.dagbok_oklarad_afgreida(text, text, text, text) from public, anon;
revoke all on function public.dagbok_oklarad_setja_aftur(bigint) from public, anon;
grant execute on function public.dagbok_oklarad_virkt() to authenticated, service_role;
grant execute on function public.dagbok_oklarad_afgreida(text, text, text, text) to authenticated, service_role;
grant execute on function public.dagbok_oklarad_setja_aftur(bigint) to authenticated, service_role;
