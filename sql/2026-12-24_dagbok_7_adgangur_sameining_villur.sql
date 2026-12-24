-- Dagbók 7 (24.12.2026): það sem enn vantaði — innskráningar og aðgangsbreytingar, sameiningar félaga, villur í appinu.
-- Allt les aðeins og bætir röðum í dagbok. Villa í skráningu fellir aldrei vistun. Engin lykilorð né tókar skráð.

-- ── Innskráningar og aðgangur (hub_adgangar: sama tafla fyrir báða vefina) ───────────────────────────────────────
create or replace function public.dagbok_tr_hub_adgangar() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare br text[] := '{}';
begin
  begin
    if tg_op = 'INSERT' then
      perform dagbok_skra('adgangur', 'stofnadur', 'hub_adgangar', new.id::text, null, null,
        'Nýr aðgangur: ' || new.nafn || ' (' || coalesce(new.rola, '-') || ')');
    elsif tg_op = 'DELETE' then
      perform dagbok_skra('adgangur', 'eytt', 'hub_adgangar', old.id::text, null, null,
        'Aðgangi ' || old.nafn || ' eytt');
    else
      if new.last_login_at is distinct from old.last_login_at and new.last_login_at is not null then
        perform set_config('app.dagbok_notandi', new.id::text, true);
        perform dagbok_skra('adgangur', 'innskraning', 'hub_adgangar', new.id::text, null, null,
          new.nafn || ' skráði sig inn');
        perform set_config('app.dagbok_notandi', '', true);
      end if;
      if new.laest_til is distinct from old.laest_til and new.laest_til > now() then
        perform set_config('app.dagbok_notandi', 'Óauðkennt', true);
        perform dagbok_skra('adgangur', 'laestur', 'hub_adgangar', new.id::text, null, null,
          'Aðgangur ' || new.nafn || ' læstur eftir rangar lykilorðstilraunir', null, null, null, 'kveikja', true);
        perform set_config('app.dagbok_notandi', '', true);
      end if;
      if new.sent_at is distinct from old.sent_at and new.sent_at is not null then
        perform dagbok_skra('adgangur', 'sendur', 'hub_adgangar', new.id::text, null, null,
          'Aðgangsupplýsingar sendar í pósti til ' || new.nafn);
      end if;
      if new.rola is distinct from old.rola then br := br || ('hlutverk ' || coalesce(old.rola, '-') || ' → ' || coalesce(new.rola, '-')); end if;
      if new.virkur is distinct from old.virkur then br := br || (case when new.virkur then 'virkjaður' else 'óvirkjaður' end)::text; end if;
      if new.sidur is distinct from old.sidur then br := br || ('síður ' || coalesce(cardinality(old.sidur), 0) || ' → ' || coalesce(cardinality(new.sidur), 0)); end if;
      if new.felog is distinct from old.felog then br := br || 'félagaaðgangur'::text; end if;
      if new.nafn is distinct from old.nafn or new.notandanafn is distinct from old.notandanafn then br := br || 'nafn eða notandanafn'::text; end if;
      if new.postfang is distinct from old.postfang or new.simi is distinct from old.simi then br := br || 'netfang eða sími'::text; end if;
      if cardinality(br) > 0 then
        perform dagbok_skra('adgangur', 'breytt', 'hub_adgangar', new.id::text, null, null,
          'Aðgangi ' || new.nafn || ' breytt: ' || array_to_string(br, ', '));
      end if;
    end if;
  exception when others then
    raise warning 'dagbok_tr_hub_adgangar: %', sqlerrm;
  end;
  return null;
end $$;

drop trigger if exists zz_dagbok on public.hub_adgangar;
create trigger zz_dagbok after insert or update or delete on public.hub_adgangar
  for each row execute function public.dagbok_tr_hub_adgangar();

-- ── Sameiningar félaga (merge_customers vistar afrit í cowork_merge_backups áður en það sameinar) ────────────────
create or replace function public.dagbok_tr_merge_backups() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v_lifir text; v_dauð text; v_fid bigint;
begin
  begin
    select x->>'nafn' into v_lifir from jsonb_array_elements(new.payload) x where (x->>'id')::bigint = new.survivor_id limit 1;
    select string_agg(coalesce(x->>'nafn', '#' || (x->>'id')), ', ') into v_dauð
      from jsonb_array_elements(new.payload) x where (x->>'id')::bigint <> new.survivor_id;
    if new.src_table = 'fyrirtaeki' then v_fid := new.survivor_id; end if;
    perform dagbok_skra('sameining', 'sameinad', new.src_table, new.survivor_id::text, v_fid, v_lifir,
      'Sameinaði „' || coalesce(v_dauð, '?') || '“ inn í „' || coalesce(v_lifir, '#' || new.survivor_id) || '“');
  exception when others then
    raise warning 'dagbok_tr_merge_backups: %', sqlerrm;
  end;
  return null;
end $$;

drop trigger if exists zz_dagbok on public.cowork_merge_backups;
create trigger zz_dagbok after insert on public.cowork_merge_backups
  for each row execute function public.dagbok_tr_merge_backups();

-- ── Villur í appinu: aðeins NÝ villa (nýtt fingrafar), ekki hver endurtekning. Auðlinda- og geymsluhreinsun sleppt. ──
create or replace function public.dagbok_tr_villur() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v_sub text; v_hver text;
begin
  begin
    if coalesce(new.tegund, '') in ('audlind', 'app:localstorage_fullt') then return null; end if;
    if (select count(*) from dagbok d where d.flokkur = 'villa' and d.ts > now() - interval '24 hours') >= 40 then return null; end if;
    begin v_sub := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub';
    exception when others then v_sub := null; end;
    v_hver := nullif(btrim(coalesce(new.notandi, '')), '');
    if coalesce(v_sub, '') not like 'hub:%' then
      perform set_config('app.dagbok_notandi', case when v_hver is null or v_hver like 'netlify:%' then 'Kerfi' else v_hver end, true);
    end if;
    perform dagbok_skra('villa', left(coalesce(new.tegund, 'villa'), 60), 'villur', new.id::text, null, null,
      'Villa í appinu (' || replace(coalesce(new.tegund, 'óþekkt'), 'app:', '') || '): ' || left(coalesce(new.skilabod, ''), 300),
      null, null, null, 'kveikja', true);
    perform set_config('app.dagbok_notandi', '', true);
  exception when others then
    raise warning 'dagbok_tr_villur: %', sqlerrm;
  end;
  return null;
end $$;

drop trigger if exists zz_dagbok on public.villur;
create trigger zz_dagbok after insert on public.villur
  for each row execute function public.dagbok_tr_villur();

revoke all on function public.dagbok_tr_hub_adgangar(), public.dagbok_tr_merge_backups(), public.dagbok_tr_villur()
  from public, anon, authenticated;

-- ── Bakfylling 30 daga (merkt 'bakfyllt'; sleppir því sem þegar er skráð) ────────────────────────────────────────
insert into public.dagbok (ts, dagur, notandi_id, notandi_nafn, er_lota, flokkur, adgerd, tafla, rod_id, lysing, heimild, villa)
select h.last_login_at, (h.last_login_at at time zone 'Atlantic/Reykjavik')::date, h.id::int, h.nafn, h.id = 10,
       'adgangur', 'innskraning', 'hub_adgangar', h.id::text, h.nafn || ' skráði sig inn (síðasta innskráning)', 'bakfyllt', false
  from public.hub_adgangar h
 where h.last_login_at > now() - interval '30 days'
   and not exists (select 1 from public.dagbok d where d.tafla = 'hub_adgangar' and d.rod_id = h.id::text and d.adgerd = 'innskraning');

insert into public.dagbok (ts, dagur, notandi_nafn, flokkur, adgerd, tafla, rod_id, fyrirtaeki_id, felag_nafn, lysing, heimild, villa)
select m.created_at, (m.created_at at time zone 'Atlantic/Reykjavik')::date, 'Óþekkt', 'sameining', 'sameinad', m.src_table,
       m.survivor_id::text, case when m.src_table = 'fyrirtaeki' then m.survivor_id end, l.nafn,
       'Sameinaði „' || coalesce(d.nofn, '?') || '“ inn í „' || coalesce(l.nafn, '#' || m.survivor_id) || '“', 'bakfyllt', false
  from public.cowork_merge_backups m
  left join lateral (select x->>'nafn' as nafn from jsonb_array_elements(m.payload) x where (x->>'id')::bigint = m.survivor_id limit 1) l on true
  left join lateral (select string_agg(coalesce(x->>'nafn', '#' || (x->>'id')), ', ') as nofn from jsonb_array_elements(m.payload) x where (x->>'id')::bigint <> m.survivor_id) d on true
 where m.created_at > now() - interval '30 days'
   and not exists (select 1 from public.dagbok b where b.flokkur = 'sameining' and b.rod_id = m.survivor_id::text and b.ts = m.created_at);

insert into public.dagbok (ts, dagur, notandi_nafn, flokkur, adgerd, tafla, rod_id, lysing, heimild, villa)
select v.fyrst_at, (v.fyrst_at at time zone 'Atlantic/Reykjavik')::date,
       case when nullif(btrim(coalesce(v.notandi, '')), '') is null or v.notandi like 'netlify:%' then 'Kerfi' else v.notandi end,
       'villa', left(coalesce(v.tegund, 'villa'), 60), 'villur', v.id::text,
       left('Villa í appinu (' || replace(coalesce(v.tegund, 'óþekkt'), 'app:', '') || '): ' || left(coalesce(v.skilabod, ''), 300), 500),
       'bakfyllt', true
  from public.villur v
 where v.fyrst_at > now() - interval '30 days'
   and coalesce(v.tegund, '') not in ('audlind', 'app:localstorage_fullt')
   and not exists (select 1 from public.dagbok d where d.tafla = 'villur' and d.rod_id = v.id::text);
