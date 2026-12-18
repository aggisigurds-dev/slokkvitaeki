-- DAGBÓK (18.12.2026, Agnar: „Daily registry … sjá villur og ókláruð verk sem við gleymum“)
--
-- Ein append-only tafla `dagbok`: hver röð = eitt handtak starfsmanns í kerfinu (hver, hvenær, hvað, á hvaða félag).
-- Skrifað af KVEIKJUM í grunninum (sjá hvert handtak, líka úr síma/Netlify/lotum), ekki af plástrum í vafranum.
-- Notandinn kemur úr starfsmannatákninu (JWT sub = 'hub:<id>', sjá netlify/functions/_sb-jwt.cjs) eða úr
-- `set_config('app.dagbok_notandi', '<id>', true)` þegar þjónustulykill skrifar (Netlify-föll).
--
-- REGLUR:
--   * Skráning FELLIR ALDREI vistun: hver kveikja og dagbok_skra gleypa villu (warning).
--   * Aðeins Admin les (RLS). Enginn UPDATE/DELETE. INSERT bara um security-definer föllin.
--   * Kveikjur eru AFTER og lesa eingöngu — þær breyta engu í reikninga-/kröfu-/kt-línunum (ORYGGISNET.md).
--   * Engin kúnnagögn í þessari skrá (repóið er opinbert).
--
-- Rofi: app_kv 'dagbok_stilling'.virkt=false slekkur á allri skráningu.

create table if not exists public.dagbok (
  id            bigint generated always as identity primary key,
  ts            timestamptz not null default now(),
  dagur         date not null default ((now() at time zone 'Atlantic/Reykjavik')::date),
  notandi_id    integer,
  notandi_nafn  text,
  er_lota       boolean not null default false,
  flokkur       text not null,
  adgerd        text not null,
  tafla         text,
  rod_id        text,
  fyrirtaeki_id bigint,
  felag_nafn    text,
  lysing        text not null,
  fyrir         jsonb,
  eftir         jsonb,
  upphaed       numeric,
  heimild       text not null default 'kveikja' check (heimild in ('kveikja','vafri','fall','bakfyllt')),
  villa         boolean not null default false
);
create index if not exists dagbok_ts_idx        on public.dagbok (ts desc);
create index if not exists dagbok_dagur_idx     on public.dagbok (dagur desc);
create index if not exists dagbok_flokkur_idx   on public.dagbok (flokkur, ts desc);
create index if not exists dagbok_notandi_idx   on public.dagbok (notandi_id, ts desc);
create index if not exists dagbok_felag_idx     on public.dagbok (fyrirtaeki_id, ts desc);

alter table public.dagbok enable row level security;
drop policy if exists dagbok_admin_les on public.dagbok;
create policy dagbok_admin_les on public.dagbok for select to authenticated
  using ((auth.jwt() ->> 'rola') = 'Admin');
revoke all on public.dagbok from anon, authenticated, public;
grant select on public.dagbok to authenticated;
grant all on public.dagbok to service_role;

insert into public.app_kv (key, value) values
  ('dagbok_stilling', '{"virkt": true, "athugasemd": "Rofi: virkt=false slekkur á skráningu í dagbok (dagbok_skra)."}'::jsonb)
on conflict (key) do nothing;

-- Hver er að verki? 1) app.dagbok_notandi (Netlify-föll) 2) JWT sub 'hub:<id>' 3) 'Kerfi' (þjónustulykill/cron) 4) 'Óauðkennt' (anon)
create or replace function public.dagbok_hver(out o_id integer, out o_nafn text, out o_lota boolean)
language plpgsql stable security definer set search_path to 'public' as $$
declare v_set text; v_claims jsonb; v_sub text;
begin
  v_set := nullif(current_setting('app.dagbok_notandi', true), '');
  if v_set is not null then
    if v_set ~ '^\d+$' then
      o_id := v_set::int;
    else
      o_nafn := v_set;
    end if;
  else
    begin
      v_claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    exception when others then v_claims := null; end;
    v_sub := v_claims ->> 'sub';
    if v_sub like 'hub:%' and substr(v_sub, 5) ~ '^\d+$' then
      o_id := substr(v_sub, 5)::int;
    elsif coalesce(v_claims ->> 'role', '') = 'anon' then
      o_nafn := 'Óauðkennt';
    else
      o_nafn := 'Kerfi';
    end if;
  end if;
  if o_id is not null then
    select h.nafn into o_nafn from public.hub_adgangar h where h.id = o_id;
    o_nafn := coalesce(o_nafn, 'Notandi ' || o_id);
  end if;
  o_lota := (o_id = 10);
end $$;

create or replace function public.dagbok_skra(
  p_flokkur text, p_adgerd text, p_tafla text, p_rod_id text, p_fid bigint, p_felag text,
  p_lysing text, p_fyrir jsonb default null, p_eftir jsonb default null, p_upphaed numeric default null,
  p_heimild text default 'kveikja', p_villa boolean default false)
returns void language plpgsql security definer set search_path to 'public' as $$
declare h record;
begin
  if not coalesce((select (value->>'virkt')::boolean from public.app_kv where key = 'dagbok_stilling'), true) then
    return;
  end if;
  select * into h from public.dagbok_hver();
  insert into public.dagbok (notandi_id, notandi_nafn, er_lota, flokkur, adgerd, tafla, rod_id, fyrirtaeki_id, felag_nafn,
                             lysing, fyrir, eftir, upphaed, heimild, villa)
  values (h.o_id, h.o_nafn, coalesce(h.o_lota, false), p_flokkur, p_adgerd, p_tafla, p_rod_id, p_fid, p_felag,
          left(p_lysing, 500), p_fyrir, p_eftir, p_upphaed, p_heimild, p_villa);
exception when others then
  raise warning 'dagbok_skra: %', sqlerrm;
end $$;
revoke all on function public.dagbok_skra(text,text,text,text,bigint,text,text,jsonb,jsonb,numeric,text,boolean) from public, anon, authenticated;
grant execute on function public.dagbok_skra(text,text,text,text,bigint,text,text,jsonb,jsonb,numeric,text,boolean) to service_role;

-- Fyrir vafra/UI-atburði sem engin kveikja sér (heimild alltaf 'vafri', hver kemur úr tákninu).
create or replace function public.dagbok_skra_vafri(p_flokkur text, p_adgerd text, p_lysing text,
  p_fid bigint default null, p_felag text default null, p_tafla text default null, p_rod_id text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if (auth.jwt() ->> 'rola') is null then return; end if;
  perform public.dagbok_skra(left(coalesce(p_flokkur,'annad'),40), left(coalesce(p_adgerd,'annad'),40), p_tafla, p_rod_id, p_fid, p_felag,
                             left(coalesce(p_lysing,''),500), null, null, null, 'vafri', false);
end $$;
revoke all on function public.dagbok_skra_vafri(text,text,text,bigint,text,text,text) from public, anon;
grant execute on function public.dagbok_skra_vafri(text,text,text,bigint,text,text,text) to authenticated, service_role;

-- ───────────────────────── KVEIKJUR (AFTER, lesa eingöngu, gleypa villur) ─────────────────────────

-- solur = reikningar/sölur: stofnað, kredit, staða, krafa send, greitt, sent í bókhald, eytt
create or replace function public.dagbok_tr_solur() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare r public.solur; fid bigint; kredit boolean; pre text;
begin
  r := case when tg_op = 'DELETE' then old else new end;
  select f.id into fid from public.fyrirtaeki f where f.id = r.customer_id;
  kredit := coalesce(r.is_credit, false) or r.credit_of is not null or r.kredit_a is not null;
  pre := case when kredit then 'Kredit ' else 'Reikningur ' end || coalesce(r.num::text, r.id::text);
  if tg_op = 'INSERT' then
    perform public.dagbok_skra(case when kredit then 'kredit' else 'reikningur' end,
      case when new.status = 'drog' then 'drog' else 'stofnad' end, 'solur', new.id::text, fid, new.customer_nafn,
      pre || case when new.status = 'drog' then ' (drög)' else '' end || ' stofnaður á ' || coalesce(new.customer_nafn,'?')
        || coalesce(' — ' || round(new.samtals)::text || ' kr', '') || coalesce(' [' || new.source || ']', ''),
      null, jsonb_build_object('status', new.status, 'source', new.source), new.samtals);
  elsif tg_op = 'UPDATE' then
    if old.status is distinct from new.status then
      perform public.dagbok_skra(case when kredit then 'kredit' else 'reikningur' end,
        case when new.status = 'void' then 'ogildur' else 'stada' end, 'solur', new.id::text, fid, new.customer_nafn,
        pre || ': staða ' || coalesce(old.status,'—') || ' → ' || coalesce(new.status,'—') || ' (' || coalesce(new.customer_nafn,'?') || ')',
        jsonb_build_object('status', old.status), jsonb_build_object('status', new.status), new.samtals);
    end if;
    if (old.krafa_sent_at is null and new.krafa_sent_at is not null)
       or (old.krafa_sendir_at is null and new.krafa_sendir_at is not null) then
      perform public.dagbok_skra('krafa', 'send', 'solur', new.id::text, fid, new.customer_nafn,
        'Krafa send vegna ' || pre || ' á ' || coalesce(new.customer_nafn,'?') || coalesce(' — ' || round(new.samtals)::text || ' kr', ''),
        null, null, new.samtals);
    end if;
    if old.paid_at is null and new.paid_at is not null then
      perform public.dagbok_skra('greidsla', 'greitt', 'solur', new.id::text, fid, new.customer_nafn,
        pre || ' greiddur' || coalesce(' (' || new.paid_method || ')', '') || ' — ' || coalesce(new.customer_nafn,'?'),
        null, jsonb_build_object('paid_method', new.paid_method), new.samtals);
    end if;
    if old.invoiced_at is null and new.invoiced_at is not null then
      perform public.dagbok_skra('reikningur', 'sendur_i_bokhald', 'solur', new.id::text, fid, new.customer_nafn,
        pre || ' sendur í bókhald — ' || coalesce(new.customer_nafn,'?'), null, null, new.samtals);
    end if;
    if old.hidden is distinct from new.hidden and coalesce(new.hidden, false) then
      perform public.dagbok_skra('eyding', 'falid', 'solur', new.id::text, fid, new.customer_nafn,
        pre || ' falinn — ' || coalesce(new.customer_nafn,'?'), null, null, new.samtals);
    end if;
  else
    perform public.dagbok_skra('eyding', 'eytt', 'solur', old.id::text, fid, old.customer_nafn,
      pre || ' EYTT úr grunni — ' || coalesce(old.customer_nafn,'?'), to_jsonb(old) - 'linur', null, old.samtals);
  end if;
  return null;
exception when others then
  raise warning 'dagbok_tr_solur: %', sqlerrm;
  return null;
end $$;
drop trigger if exists zz_dagbok on public.solur;
create trigger zz_dagbok after insert or update or delete on public.solur for each row execute function public.dagbok_tr_solur();

-- verkbeidnir = verkstæðið: tæki tekið inn (received), tilbúið (ready), afhent (collected), eytt
create or replace function public.dagbok_tr_verkbeidnir() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare lbl text;
begin
  lbl := 'Verkbeiðni ' || coalesce(new.num::text, new.id::text) || ' (' || coalesce(new.customer, '?') || ')';
  if tg_op = 'INSERT' then
    perform public.dagbok_skra('taeki_inn', 'tekid_inn', 'verkbeidnir', new.id::text, null, new.customer,
      'Tæki tekið inn: ' || lbl || ' — staða ' || coalesce(new.status,'—'), null, jsonb_build_object('status', new.status), new.verd);
  elsif old.status is distinct from new.status then
    perform public.dagbok_skra(
      case when new.status = 'collected' then 'taeki_afhent' when new.status = 'eytt' then 'eyding' else 'taeki_inn' end,
      case new.status when 'collected' then 'afhent' when 'ready' then 'tilbuid' when 'eytt' then 'eytt' else 'stada' end,
      'verkbeidnir', new.id::text, null, new.customer,
      lbl || ': ' || coalesce(old.status,'—') || ' → ' || coalesce(new.status,'—'),
      jsonb_build_object('status', old.status), jsonb_build_object('status', new.status), new.verd);
  end if;
  return null;
exception when others then
  raise warning 'dagbok_tr_verkbeidnir: %', sqlerrm;
  return null;
end $$;
drop trigger if exists zz_dagbok on public.verkbeidnir;
create trigger zz_dagbok after insert or update on public.verkbeidnir for each row execute function public.dagbok_tr_verkbeidnir();

-- uttaeki: aðeins vörsluskipti (INSERT er EKKI skráð — tækjaskráin er flutt inn í lotum og væri bara hávaði)
create or replace function public.dagbok_tr_uttaeki() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare lbl text;
begin
  lbl := 'Tæki ' || coalesce(new.serial, new.id::text) || coalesce(' (' || new.type || ')', '') || ' — ' || coalesce(new.client, '?');
  if old.received_at is null and new.received_at is not null then
    perform public.dagbok_skra('taeki_inn', 'tekid_inn', 'uttaeki', new.id::text, new.fyrirtaeki_id, new.client, lbl || ' tekið inn', null, null, null);
  end if;
  if (old.custody_status is distinct from new.custody_status and new.custody_status = 'afhent')
     or (old.picked_up_at is null and new.picked_up_at is not null) then
    perform public.dagbok_skra('taeki_afhent', 'afhent', 'uttaeki', new.id::text, new.fyrirtaeki_id, new.client, lbl || ' afhent', null, null, null);
  end if;
  return null;
exception when others then
  raise warning 'dagbok_tr_uttaeki: %', sqlerrm;
  return null;
end $$;
drop trigger if exists zz_dagbok on public.uttaeki;
create trigger zz_dagbok after update on public.uttaeki for each row execute function public.dagbok_tr_uttaeki();

-- thjonustubeidni = Þjónustuborð: staða breytist (Í vinnslu / Tilbúið / Lokað …) eða mál lokað
create or replace function public.dagbok_tr_thjonustubeidni() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if old.status is distinct from new.status then
    perform public.dagbok_skra('i_vinnslu', coalesce(new.status, 'ovist'), 'thjonustubeidni', new.id::text, new.fyrirtaeki_id, new.customer_nafn,
      'Mál #' || new.id || ' „' || left(coalesce(new.title, ''), 80) || '“: ' || coalesce(old.status,'—') || ' → ' || coalesce(new.status,'—'),
      jsonb_build_object('status', old.status), jsonb_build_object('status', new.status), null);
  end if;
  return null;
exception when others then
  raise warning 'dagbok_tr_thjonustubeidni: %', sqlerrm;
  return null;
end $$;
drop trigger if exists zz_dagbok on public.thjonustubeidni;
create trigger zz_dagbok after update on public.thjonustubeidni for each row execute function public.dagbok_tr_thjonustubeidni();

-- fyrirtaeki: kennitala breytist · inn/út úr þjónustu · eytt (mjúkt)
create or replace function public.dagbok_tr_fyrirtaeki() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if old.kennitala is distinct from new.kennitala then
    perform public.dagbok_skra('kt_breyting', 'kt_breytt', 'fyrirtaeki', new.id::text, new.id, new.nafn,
      'Kennitala félags breytt: ' || coalesce(new.nafn,'?') || ' (' || coalesce(old.kennitala,'—') || ' → ' || coalesce(new.kennitala,'—') || ')',
      jsonb_build_object('kennitala', old.kennitala), jsonb_build_object('kennitala', new.kennitala), null);
  end if;
  if old.er_i_thjonustu is distinct from new.er_i_thjonustu then
    perform public.dagbok_skra('thjonusta', case when new.er_i_thjonustu then 'inn' else 'ut' end, 'fyrirtaeki', new.id::text, new.id, new.nafn,
      coalesce(new.nafn,'?') || case when new.er_i_thjonustu then ' sett í þjónustu' else ' tekið úr þjónustu' end,
      jsonb_build_object('er_i_thjonustu', old.er_i_thjonustu), jsonb_build_object('er_i_thjonustu', new.er_i_thjonustu), null);
  end if;
  if old.deleted_at is null and new.deleted_at is not null then
    perform public.dagbok_skra('eyding', 'eytt_mjukt', 'fyrirtaeki', new.id::text, new.id, new.nafn,
      'Félag fjarlægt: ' || coalesce(new.nafn,'?'), null, null, null);
  end if;
  return null;
exception when others then
  raise warning 'dagbok_tr_fyrirtaeki: %', sqlerrm;
  return null;
end $$;
drop trigger if exists zz_dagbok on public.fyrirtaeki;
create trigger zz_dagbok after update on public.fyrirtaeki for each row execute function public.dagbok_tr_fyrirtaeki();
