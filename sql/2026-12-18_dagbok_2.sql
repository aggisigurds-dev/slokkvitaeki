-- DAGBÓK 2 (18.12.2026): tilboð · dagskrá · verð · lager · SMS · afsláttur + skráning úr Netlify-föllum.
-- Sömu reglur og í 2026-12-18_dagbok.sql: AFTER-kveikjur, lesa eingöngu, gleypa villur, engin kúnnagögn í skránni.

-- Netlify-föll skrifa með þjónustulykli og vita hver starfsmaðurinn er (hub_user-kakan) — þau gefa hann upp sjálf.
create or replace function public.dagbok_skra_fall(
  p_notandi_id integer, p_notandi_nafn text, p_flokkur text, p_adgerd text, p_tafla text, p_rod_id text,
  p_fid bigint, p_felag text, p_lysing text, p_upphaed numeric default null, p_villa boolean default false)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_nafn text := p_notandi_nafn;
begin
  if not coalesce((select (value->>'virkt')::boolean from public.app_kv where key = 'dagbok_stilling'), true) then return; end if;
  if p_notandi_id is not null then
    select h.nafn into v_nafn from public.hub_adgangar h where h.id = p_notandi_id;
  end if;
  insert into public.dagbok (notandi_id, notandi_nafn, er_lota, flokkur, adgerd, tafla, rod_id, fyrirtaeki_id, felag_nafn, lysing, upphaed, heimild, villa)
  values (p_notandi_id, coalesce(v_nafn, 'Kerfi'), (p_notandi_id = 10), left(coalesce(p_flokkur,'annad'),40), left(coalesce(p_adgerd,'annad'),40),
          p_tafla, p_rod_id, p_fid, p_felag, left(coalesce(p_lysing,''),500), p_upphaed, 'fall', coalesce(p_villa,false));
exception when others then
  raise warning 'dagbok_skra_fall: %', sqlerrm;
end $$;
revoke all on function public.dagbok_skra_fall(integer,text,text,text,text,text,bigint,text,text,numeric,boolean) from public, anon, authenticated;
grant execute on function public.dagbok_skra_fall(integer,text,text,text,text,text,bigint,text,text,numeric,boolean) to service_role;

-- tilbod: stofnað / staða breytist
create or replace function public.dagbok_tr_tilbod() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare lbl text;
begin
  lbl := 'Tilboð ' || coalesce(new.num::text, new.id::text) || ' á ' || coalesce(new.company_nafn, '?');
  if tg_op = 'INSERT' then
    perform public.dagbok_skra('tilbod', 'stofnad', 'tilbod', new.id::text, new.company_id, new.company_nafn,
      lbl || ' gert' || coalesce(' — ' || round(new.samtals)::text || ' kr', '') || ' (' || coalesce(new.status,'—') || ')',
      null, jsonb_build_object('status', new.status), new.samtals);
  elsif old.status is distinct from new.status then
    perform public.dagbok_skra('tilbod', 'stada', 'tilbod', new.id::text, new.company_id, new.company_nafn,
      lbl || ': ' || coalesce(old.status,'—') || ' → ' || coalesce(new.status,'—'),
      jsonb_build_object('status', old.status), jsonb_build_object('status', new.status), new.samtals);
  elsif old.samtals is distinct from new.samtals then
    perform public.dagbok_skra('tilbod', 'upphaed_breytt', 'tilbod', new.id::text, new.company_id, new.company_nafn,
      lbl || ' uppfært: ' || coalesce(round(old.samtals)::text,'—') || ' → ' || coalesce(round(new.samtals)::text,'—') || ' kr',
      jsonb_build_object('samtals', old.samtals), jsonb_build_object('samtals', new.samtals), new.samtals);
  end if;
  return null;
exception when others then
  raise warning 'dagbok_tr_tilbod: %', sqlerrm;
  return null;
end $$;
drop trigger if exists zz_dagbok on public.tilbod;
create trigger zz_dagbok after insert or update on public.tilbod for each row execute function public.dagbok_tr_tilbod();

-- dagskra: sett á dagskrá / staða eða tími breytist / fjarlægt
create or replace function public.dagbok_tr_dagskra() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare r public.dagskra;
begin
  r := case when tg_op = 'DELETE' then old else new end;
  if tg_op = 'INSERT' then
    perform public.dagbok_skra('dagskra', 'sett', 'dagskra', new.id::text, null, new.client,
      'Sett á dagskrá ' || coalesce(new.date::text,'?') || coalesce(' kl. ' || new.time::text, '') || ': ' || coalesce(new.client,'?') ||
      coalesce(' (' || new.tech || ')', '') || coalesce(' — ' || new.units::text || ' tæki', ''), null, null, null);
  elsif tg_op = 'UPDATE' then
    if old.date is distinct from new.date or old.time is distinct from new.time then
      perform public.dagbok_skra('dagskra', 'faert', 'dagskra', new.id::text, null, new.client,
        'Dagskrá færð: ' || coalesce(new.client,'?') || ' ' || coalesce(old.date::text,'?') || ' → ' || coalesce(new.date::text,'?'),
        jsonb_build_object('date', old.date, 'time', old.time), jsonb_build_object('date', new.date, 'time', new.time), null);
    end if;
    if old.status is distinct from new.status then
      perform public.dagbok_skra('dagskra', 'stada', 'dagskra', new.id::text, null, new.client,
        'Dagskrárliður ' || coalesce(new.client,'?') || ' ' || coalesce(new.date::text,'') || ': ' || coalesce(old.status,'—') || ' → ' || coalesce(new.status,'—'),
        jsonb_build_object('status', old.status), jsonb_build_object('status', new.status), null);
    end if;
  else
    perform public.dagbok_skra('dagskra', 'fjarlaegt', 'dagskra', old.id::text, null, old.client,
      'Tekið af dagskrá: ' || coalesce(old.client,'?') || ' ' || coalesce(old.date::text,''), null, null, null);
  end if;
  return null;
exception when others then
  raise warning 'dagbok_tr_dagskra: %', sqlerrm;
  return null;
end $$;
drop trigger if exists zz_dagbok on public.dagskra;
create trigger zz_dagbok after insert or update or delete on public.dagskra for each row execute function public.dagbok_tr_dagskra();

-- vorur: verð breytist (söluverð, listaverð, kostnaðarverð)
create or replace function public.dagbok_tr_vorur() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if old.verd_an_vsk is distinct from new.verd_an_vsk then
    perform public.dagbok_skra('verd', 'soluverd', 'vorur', new.id::text, null, null,
      'Verð breytt: ' || coalesce(new.nafn,'?') || ' ' || coalesce(round(old.verd_an_vsk)::text,'—') || ' → ' || coalesce(round(new.verd_an_vsk)::text,'—') || ' kr án VSK',
      jsonb_build_object('verd_an_vsk', old.verd_an_vsk), jsonb_build_object('verd_an_vsk', new.verd_an_vsk), new.verd_an_vsk);
  end if;
  if old.listaverd is distinct from new.listaverd then
    perform public.dagbok_skra('verd', 'listaverd', 'vorur', new.id::text, null, null,
      'Listaverð breytt: ' || coalesce(new.nafn,'?') || ' ' || coalesce(round(old.listaverd)::text,'—') || ' → ' || coalesce(round(new.listaverd)::text,'—') || ' kr',
      jsonb_build_object('listaverd', old.listaverd), jsonb_build_object('listaverd', new.listaverd), new.listaverd);
  end if;
  if old.kostnadarverd is distinct from new.kostnadarverd then
    perform public.dagbok_skra('verd', 'kostnadarverd', 'vorur', new.id::text, null, null,
      'Kostnaðarverð breytt: ' || coalesce(new.nafn,'?') || ' ' || coalesce(round(old.kostnadarverd)::text,'—') || ' → ' || coalesce(round(new.kostnadarverd)::text,'—') || ' kr',
      jsonb_build_object('kostnadarverd', old.kostnadarverd), jsonb_build_object('kostnadarverd', new.kostnadarverd), new.kostnadarverd);
  end if;
  if old.birgdir is distinct from new.birgdir then
    perform public.dagbok_skra('lager', 'birgdir', 'vorur', new.id::text, null, null,
      'Lagerstaða: ' || coalesce(new.nafn,'?') || ' ' || coalesce(old.birgdir::text,'—') || ' → ' || coalesce(new.birgdir::text,'—'),
      jsonb_build_object('birgdir', old.birgdir), jsonb_build_object('birgdir', new.birgdir), null);
  end if;
  return null;
exception when others then
  raise warning 'dagbok_tr_vorur: %', sqlerrm;
  return null;
end $$;
drop trigger if exists zz_dagbok on public.vorur;
create trigger zz_dagbok after update on public.vorur for each row execute function public.dagbok_tr_vorur();

-- birgdir (lagertafla): magn og verð
create or replace function public.dagbok_tr_birgdir() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if old.magn is distinct from new.magn then
    perform public.dagbok_skra('lager', 'magn', 'birgdir', new.id::text, null, null,
      'Lagerstaða: ' || coalesce(new.nafn,'?') || ' ' || coalesce(old.magn::text,'—') || ' → ' || coalesce(new.magn::text,'—') || coalesce(' ' || new.eining, ''),
      jsonb_build_object('magn', old.magn), jsonb_build_object('magn', new.magn), null);
  end if;
  if old.verd_an_vsk is distinct from new.verd_an_vsk then
    perform public.dagbok_skra('verd', 'birgdaverd', 'birgdir', new.id::text, null, null,
      'Verð á lagervöru breytt: ' || coalesce(new.nafn,'?') || ' ' || coalesce(round(old.verd_an_vsk)::text,'—') || ' → ' || coalesce(round(new.verd_an_vsk)::text,'—') || ' kr',
      jsonb_build_object('verd_an_vsk', old.verd_an_vsk), jsonb_build_object('verd_an_vsk', new.verd_an_vsk), new.verd_an_vsk);
  end if;
  return null;
exception when others then
  raise warning 'dagbok_tr_birgdir: %', sqlerrm;
  return null;
end $$;
drop trigger if exists zz_dagbok on public.birgdir;
create trigger zz_dagbok after update on public.birgdir for each row execute function public.dagbok_tr_birgdir();

-- vorur_hreyfingar (509): hver hreyfing á lager
create or replace function public.dagbok_tr_vorur_hreyfingar() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare vn text;
begin
  select v.nafn into vn from public.vorur v where v.id = new.vara_id;
  perform public.dagbok_skra('lager', coalesce(new.tegund, 'hreyfing'), 'vorur_hreyfingar', new.id::text, null, null,
    'Lagerhreyfing (' || coalesce(new.tegund,'?') || '): ' || coalesce(vn, 'vara ' || new.vara_id) || ' ' || coalesce(new.magn::text,'?') || ' stk' ||
    coalesce(' — lager ' || new.birgdir_fyrir::text || ' → ' || new.birgdir_eftir::text, ''),
    jsonb_build_object('birgdir', new.birgdir_fyrir), jsonb_build_object('birgdir', new.birgdir_eftir), null);
  return null;
exception when others then
  raise warning 'dagbok_tr_vorur_hreyfingar: %', sqlerrm;
  return null;
end $$;
drop trigger if exists zz_dagbok on public.vorur_hreyfingar;
create trigger zz_dagbok after insert on public.vorur_hreyfingar for each row execute function public.dagbok_tr_vorur_hreyfingar();

-- sms_saga: hver SMS-tilraun (netlify/functions/sms-send.js skrifar röðina með þjónustulykli)
create or replace function public.dagbok_tr_sms_saga() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public.dagbok_skra('sent_ut', case when new.status in ('sent','pending','delivered') then 'sms_sent' else 'sms_mistokst' end, 'sms_saga', new.id::text, null, new.nafn,
    'SMS ' || case when new.status in ('sent','pending','delivered') then 'sent' else 'MISTÓKST (' || coalesce(new.status,'?') || ')' end ||
    ' til ' || coalesce(new.nafn, 'viðtakanda') || coalesce(' [' || new.tegund || ']', ''),
    null, jsonb_build_object('status', new.status, 'uppruni', new.uppruni), null, 'kveikja', coalesce(new.status, '') not in ('sent','pending','delivered'));
  return null;
exception when others then
  raise warning 'dagbok_tr_sms_saga: %', sqlerrm;
  return null;
end $$;
drop trigger if exists zz_dagbok on public.sms_saga;
create trigger zz_dagbok after insert on public.sms_saga for each row execute function public.dagbok_tr_sms_saga();

-- fyrirtaeki: bæta afslætti við (afsláttur er á félaginu, ekki staðnum)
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
  if old.afslattur_pct is distinct from new.afslattur_pct then
    perform public.dagbok_skra('afslattur', 'breytt', 'fyrirtaeki', new.id::text, new.id, new.nafn,
      'Afsláttur breyttur: ' || coalesce(new.nafn,'?') || ' ' || coalesce(old.afslattur_pct::text,'0') || '% → ' || coalesce(new.afslattur_pct::text,'0') || '%',
      jsonb_build_object('afslattur_pct', old.afslattur_pct), jsonb_build_object('afslattur_pct', new.afslattur_pct), null);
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
