-- DAGBÓK 4 (18.12.2026): (a) nafn starfsmanns frá Netlify-föllum í stað „Kerfi" · (b) ekki tvöföld „Krafa send".
-- Applied to osfdzskyvisifcwyjkuk as migration dagbok_4_nafn_og_tvitekning.
--
-- (b) ORSÖK TVÍTEKNINGARINNAR (Agnar sá hverja kröfu tvisvar): payday-push tekur FRÁTEKT með solur.krafa_sendir_at (lás sem rennur út),
--     og þegar sendingin tekst setur hann krafa_sent_at og tæmir krafa_sendir_at. Kveikjan skráði bæði lásinn og sendinguna sem „Krafa send".
--     Nú skráist „Krafa send" AÐEINS þegar krafa_sent_at fer úr null í gildi; krafa_sent_at → null skráist sem „Krafa afturkölluð"
--     (payday-push gerir það þegar sending er afturkölluð). Gömlu tvítekningarnar eru felldar út (aðeins raðir sem kveikjan bjó til).
--
-- (a) NAFN: Netlify-föll skrifa með þjónustulykli, svo kveikjan sér engan notanda. Fallið merkir (tafla, röð) með nafni áður en það
--     skrifar (dagbok_hver_setja); dagbok_skra les merkið ef notandinn er annars „Kerfi". Merkið rennur út (sjálfgefið 180 s) og
--     er bundið við EINA röð, svo það getur aldrei hallað nafni á aðra aðgerð.

create table if not exists public.dagbok_hver_bid (
  tafla text not null, rod_id text not null, notandi_id integer, notandi_nafn text,
  rennur_ut timestamptz not null, primary key (tafla, rod_id)
);
alter table public.dagbok_hver_bid enable row level security;
revoke all on public.dagbok_hver_bid from anon, authenticated, public;
grant all on public.dagbok_hver_bid to service_role;

create or replace function public.dagbok_hver_setja(p_tafla text, p_rod_id text, p_notandi_id integer, p_notandi_nafn text, p_sek integer default 180)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if p_tafla is null or p_rod_id is null or (p_notandi_id is null and nullif(p_notandi_nafn, '') is null) then return; end if;
  insert into public.dagbok_hver_bid (tafla, rod_id, notandi_id, notandi_nafn, rennur_ut)
  values (p_tafla, p_rod_id, p_notandi_id, nullif(p_notandi_nafn, ''), now() + make_interval(secs => least(greatest(coalesce(p_sek, 180), 10), 900)))
  on conflict (tafla, rod_id) do update set notandi_id = excluded.notandi_id, notandi_nafn = excluded.notandi_nafn, rennur_ut = excluded.rennur_ut;
  delete from public.dagbok_hver_bid where rennur_ut < now() - interval '1 hour';
exception when others then
  raise warning 'dagbok_hver_setja: %', sqlerrm;
end $$;
revoke all on function public.dagbok_hver_setja(text,text,integer,text,integer) from public, anon, authenticated;
grant execute on function public.dagbok_hver_setja(text,text,integer,text,integer) to service_role;

create or replace function public.dagbok_skra(
  p_flokkur text, p_adgerd text, p_tafla text, p_rod_id text, p_fid bigint, p_felag text,
  p_lysing text, p_fyrir jsonb default null, p_eftir jsonb default null, p_upphaed numeric default null,
  p_heimild text default 'kveikja', p_villa boolean default false)
returns void language plpgsql security definer set search_path to 'public' as $$
declare h record; v_id integer; v_nafn text; v_lota boolean; b record;
begin
  if not coalesce((select (value->>'virkt')::boolean from public.app_kv where key = 'dagbok_stilling'), true) then
    return;
  end if;
  select * into h from public.dagbok_hver();
  v_id := h.o_id; v_nafn := h.o_nafn; v_lota := coalesce(h.o_lota, false);
  if v_id is null and v_nafn = 'Kerfi' and p_tafla is not null and p_rod_id is not null then
    select * into b from public.dagbok_hver_bid x where x.tafla = p_tafla and x.rod_id = p_rod_id and x.rennur_ut > now();
    if found then
      v_id := b.notandi_id;
      v_nafn := b.notandi_nafn;
      if v_id is not null then select hh.nafn into v_nafn from public.hub_adgangar hh where hh.id = v_id; v_lota := (v_id = 10); end if;
      v_nafn := coalesce(v_nafn, 'Kerfi');
    end if;
  end if;
  insert into public.dagbok (notandi_id, notandi_nafn, er_lota, flokkur, adgerd, tafla, rod_id, fyrirtaeki_id, felag_nafn,
                             lysing, fyrir, eftir, upphaed, heimild, villa)
  values (v_id, v_nafn, v_lota, p_flokkur, p_adgerd, p_tafla, p_rod_id, p_fid, p_felag,
          left(p_lysing, 500), p_fyrir, p_eftir, p_upphaed, p_heimild, p_villa);
exception when others then
  raise warning 'dagbok_skra: %', sqlerrm;
end $$;

-- solur: „Krafa send" aðeins þegar krafa_sent_at verður til (krafa_sendir_at er frátektarlás, ekki sending)
create or replace function public.dagbok_tr_solur() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare r public.solur; fid bigint; kredit boolean; pre text;
begin
  r := case when tg_op = 'DELETE' then old else new end;
  select f.id into fid from public.fyrirtaeki f where f.id::text = r.customer_id::text;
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
    if old.krafa_sent_at is null and new.krafa_sent_at is not null then
      perform public.dagbok_skra('krafa', 'send', 'solur', new.id::text, fid, new.customer_nafn,
        'Krafa send vegna ' || pre || ' á ' || coalesce(new.customer_nafn,'?') || coalesce(' — ' || round(new.samtals)::text || ' kr', ''),
        null, null, new.samtals);
    elsif old.krafa_sent_at is not null and new.krafa_sent_at is null then
      perform public.dagbok_skra('krafa', 'afturkollud', 'solur', new.id::text, fid, new.customer_nafn,
        'Krafa AFTURKÖLLUÐ vegna ' || pre || ' á ' || coalesce(new.customer_nafn,'?') || coalesce(' — ' || round(new.samtals)::text || ' kr', ''),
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

-- hreinsun: tvöföld „Krafa send" (frátektarlásinn) — halda nýjustu röð hverrar sölu; bakfylltar raðir án krafa_sent_at (aðeins lás)
delete from public.dagbok d
where d.tafla = 'solur' and d.flokkur = 'krafa' and d.adgerd = 'send' and d.heimild = 'kveikja'
  and exists (select 1 from public.dagbok e where e.tafla = 'solur' and e.flokkur = 'krafa' and e.adgerd = 'send' and e.heimild = 'kveikja' and e.rod_id = d.rod_id and e.id > d.id);
delete from public.dagbok d using public.solur s
where d.heimild = 'bakfyllt' and d.flokkur = 'krafa' and d.tafla = 'solur' and s.id::text = d.rod_id and s.krafa_sent_at is null;
