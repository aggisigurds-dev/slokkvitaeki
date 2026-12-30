-- Dagbók 12: ný mál á Þjónustuborði skrást, prófanir bera nafnið „Prófun“, og eldri „Óþekkt“ fær nafn
-- þar sem heimildin segir það (annars „Ekki skráð (eldri saga)“).

-- 1) Nöfnin: prófanir fyrst, svo Claude, svo eitt nafn á mann.
create or replace function public.dagbok_tr_claude_nafn()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  if coalesce(new.felag_nafn, '') ~* '^(test fyrirtæki|zzz)' then
    new.notandi_nafn := 'Prófun';
  elsif coalesce(new.er_lota, false) or coalesce(new.notandi_id = 10, false) or coalesce(new.notandi_nafn ~ '^Lota( \(|$)', false) then
    new.notandi_nafn := 'Claude';
    new.er_lota := true;
  elsif new.notandi_nafn = 'Agnar' then
    new.notandi_nafn := 'Agnar Sigurðsson';
  elsif new.notandi_nafn = 'Hákon' then
    new.notandi_nafn := 'Hákon Baldvinsson';
  end if;
  return new;
end $$;

-- 2) Ný mál á Þjónustuborðinu.
create or replace function public.dagbok_tr_thjonustubeidni_nytt()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  perform public.dagbok_skra('nytt_mal', 'stofnad', 'thjonustubeidni', new.id::text, new.fyrirtaeki_id, new.customer_nafn,
    'Nýtt mál #' || new.id || ' „' || left(coalesce(new.title, ''), 80) || '“'
      || case when coalesce(new.created_by, '') <> '' then ' (frá ' || new.created_by || ')' else '' end,
    null, jsonb_build_object('status', new.status, 'assigned_to', new.assigned_to), null);
  return null;
exception when others then
  raise warning 'dagbok_tr_thjonustubeidni_nytt: %', sqlerrm;
  return null;
end $$;

drop trigger if exists zz_dagbok_nytt on public.thjonustubeidni;
create trigger zz_dagbok_nytt after insert on public.thjonustubeidni
  for each row execute function public.dagbok_tr_thjonustubeidni_nytt();

-- 3) Bakfylling nýrra mála frá sama degi og önnur bakfylling Dagbókarinnar.
insert into public.dagbok (ts, dagur, notandi_nafn, er_lota, flokkur, adgerd, tafla, rod_id, fyrirtaeki_id, felag_nafn, lysing, heimild)
select t.created_at, (t.created_at at time zone 'Atlantic/Reykjavik')::date,
  case when t.created_by ~* '^claude' then 'Claude' when t.created_by = 'Agnar' then 'Agnar Sigurðsson'
       when t.created_by is null then 'Ekki skráð (eldri saga)' else 'Kerfi' end,
  coalesce(t.created_by ~* '^claude', false),
  'nytt_mal', 'stofnad', 'thjonustubeidni', t.id::text, t.fyrirtaeki_id, t.customer_nafn,
  'Nýtt mál #' || t.id || ' „' || left(coalesce(t.title, ''), 80) || '“'
    || case when coalesce(t.created_by, '') <> '' then ' (frá ' || t.created_by || ')' else '' end,
  'bakfyllt'
from public.thjonustubeidni t
where t.created_at >= '2026-11-18'
  and not exists (select 1 from public.dagbok d where d.flokkur = 'nytt_mal' and d.rod_id = t.id::text);

-- 4) Eldri „Óþekkt“: verkbeiðnir og reikningar fá starfsmann sölunnar (sala og verkbeiðni verða til í sömu aðgerð).
update public.dagbok d set notandi_nafn = case trim(s.starfsmadur) when 'Agnar' then 'Agnar Sigurðsson' when 'Hákon' then 'Hákon Baldvinsson' else trim(s.starfsmadur) end
from public.verkbeidnir v
join public.solur s on s.num = regexp_replace(v.num, '-V\d+$', '')
where d.notandi_nafn = 'Óþekkt' and d.tafla = 'verkbeidnir' and d.rod_id = v.id::text
  and nullif(trim(s.starfsmadur), '') is not null
  and abs(extract(epoch from (s.created_at - v.created_at))) < 120;

update public.dagbok d set notandi_nafn = case trim(s.starfsmadur) when 'Agnar' then 'Agnar Sigurðsson' when 'Hákon' then 'Hákon Baldvinsson' else trim(s.starfsmadur) end
from public.solur s
where d.notandi_nafn = 'Óþekkt' and d.tafla = 'solur' and d.flokkur = 'reikningur' and d.adgerd = 'stofnad' and d.rod_id = s.id::text
  and nullif(trim(s.starfsmadur), '') is not null;

-- Það sem engin heimild nefnir.
update public.dagbok set notandi_nafn = 'Ekki skráð (eldri saga)' where notandi_nafn = 'Óþekkt' and heimild = 'bakfyllt';

-- 5) Eldri prófanafærslur.
update public.dagbok set notandi_nafn = 'Prófun' where felag_nafn ~* '^(test fyrirtæki|zzz)';
