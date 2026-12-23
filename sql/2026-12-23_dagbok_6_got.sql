-- Dagbók 6 — götin sem mældust 23.12.2026: skýrslur, Bílstjóra-appið, þjónustutöflur/dagskrá/tilboð/verðskrár (app_settings),
-- afsláttarhópar, og beinar SQL-skriftir lota merktar sérstaklega í stað „Kerfi".
-- Reglan óbreytt: skráning fellir ALDREI vistun (allt í exception-blokk). Engin kúnnagögn í þessari skrá.

-- ── Hver: bein SQL-skrift (ekki um appið) er ekki „Kerfi" ──────────────────────────────────────────────
create or replace function public.dagbok_hver(out o_id integer, out o_nafn text, out o_lota boolean)
returns record language plpgsql stable security definer set search_path to 'public' as $function$
declare v_set text; v_claims jsonb; v_sub text;
begin
  o_lota := false;
  v_set := nullif(current_setting('app.dagbok_notandi', true), '');
  if v_set is not null then
    if v_set ~ '^\d+$' then o_id := v_set::int; else o_nafn := v_set; end if;
  else
    begin v_claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    exception when others then v_claims := null; end;
    v_sub := v_claims ->> 'sub';
    if v_sub like 'hub:%' and substr(v_sub, 5) ~ '^\d+$' then
      o_id := substr(v_sub, 5)::int;
    elsif coalesce(v_claims ->> 'role', '') = 'anon' then
      o_nafn := 'Óauðkennt';
    elsif v_claims is null and session_user <> 'authenticator' and coalesce(current_setting('application_name', true), '') !~* 'cron' then
      o_nafn := 'Bein SQL-skrift (lota)'; o_lota := true;
    else
      o_nafn := 'Kerfi';
    end if;
  end if;
  if o_id is not null then
    select h.nafn into o_nafn from public.hub_adgangar h where h.id = o_id;
    o_nafn := coalesce(o_nafn, 'Notandi ' || o_id);
    o_lota := (o_id = 10);
  end if;
end $function$;

-- ── Skýrslur, samningar o.fl. skjöl (reikningar eru skráðir úr solur) ──────────────────────────────────
create or replace function public.dagbok_tr_customer_documents() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare v_nafn text; v_hvad text; v_adgerd text;
begin
  begin
    if coalesce(new.doc_type, '') = 'reikningur' or coalesce(new.is_duplicate, false) then return new; end if;
    if tg_op = 'UPDATE' then
      if new.storage_path is not distinct from old.storage_path then return new; end if;
      v_adgerd := 'endurgerd';
    else v_adgerd := 'stofnud'; end if;
    select f.nafn into v_nafn from public.fyrirtaeki f where f.id = new.fyrirtaeki_id;
    v_hvad := case new.doc_type when 'uttektarskyrsla' then 'Úttektarskýrsla' when 'brunakerfi' then 'Brunakerfisskýrsla'
                                when 'stigleidsla' then 'Stigleiðsluskýrsla' when 'samningur' then 'Samningur' else 'Skjal (' || new.doc_type || ')' end;
    perform public.dagbok_skra('skyrsla', v_adgerd, 'customer_documents', new.id::text, new.fyrirtaeki_id, coalesce(v_nafn, new.customer_name),
      v_hvad || ' ' || coalesce(new.year::text, '') || case when v_adgerd = 'endurgerd' then ' endurgerð' else ' vistuð' end || ' — ' || coalesce(v_nafn, new.customer_name, 'óþekkt félag'));
  exception when others then raise warning 'dagbok_tr_customer_documents: %', sqlerrm; end;
  return new;
end $function$;
drop trigger if exists zz_dagbok on public.customer_documents;
create trigger zz_dagbok after insert or update of storage_path on public.customer_documents for each row execute function public.dagbok_tr_customer_documents();

-- ── Bílstjóra-appið: ein færsla á starfsmann, félag, aðgerð og dag (ping ekki skráð) ───────────────────
create or replace function public.dagbok_tr_bilstjori() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare v_hvad text; v_dagur date; v_uid integer;
begin
  begin
    if coalesce(new.action, '') in ('', 'ping') then return new; end if;
    v_dagur := (coalesce(new.created_at, now()) at time zone 'Atlantic/Reykjavik')::date;
    if exists (select 1 from public.dagbok d where d.dagur = v_dagur and d.flokkur = 'bilstjori' and d.adgerd = new.action
                 and d.notandi_nafn = coalesce(new.employee, 'Bílstjóri') and d.fyrirtaeki_id is not distinct from new.co_id::bigint) then
      return new;
    end if;
    v_hvad := case new.action when 'visit' then 'Heimsókn skráð' when 'yfirfarid' then 'Tæki yfirfarin' when 'company_done' then 'Félag klárað'
                              when 'verkstaedi' then 'Tæki sett á verkstæði' when 'vinnsla_on' then 'Sett í vinnslu' when 'delete_unit' then 'Tæki fjarlægt'
                              else new.action end;
    perform public.dagbok_skra_fall(null, coalesce(new.employee, 'Bílstjóri'), 'bilstjori', new.action, 'bilstjori_vakt', new.id::text,
      new.co_id::bigint, new.co_nafn, v_hvad || ' í Bílstjóra-appinu — ' || coalesce(new.co_nafn, 'óþekkt félag'));
  exception when others then raise warning 'dagbok_tr_bilstjori: %', sqlerrm; end;
  return new;
end $function$;
drop trigger if exists zz_dagbok on public.bilstjori_vakt;
create trigger zz_dagbok after insert on public.bilstjori_vakt for each row execute function public.dagbok_tr_bilstjori();

-- ── Afsláttarhópar ─────────────────────────────────────────────────────────────────────────────────────
create or replace function public.dagbok_tr_discount_tiers() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
begin
  begin
    perform public.dagbok_skra('afslattur', case when tg_op = 'INSERT' then 'stofnadur' else 'breyttur' end, 'discount_tiers', new.id::text,
      null, null, 'Afsláttarhópur „' || coalesce(new.tier_name, new.id::text) || '" ' || case when tg_op = 'INSERT' then 'stofnaður' else 'breyttur' end);
  exception when others then raise warning 'dagbok_tr_discount_tiers: %', sqlerrm; end;
  return new;
end $function$;
drop trigger if exists zz_dagbok on public.discount_tiers;
create trigger zz_dagbok after insert or update on public.discount_tiers for each row execute function public.dagbok_tr_discount_tiers();

-- ── app_settings: þjónustutöflur (Ársskoðun), dagskrá, tilboð/samningar, verðskrár ─────────────────────
create or replace function public.dagbok_tr_app_settings() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare
  o jsonb := coalesce(old.settings, '{}'::jsonb); n jsonb := coalesce(new.settings, '{}'::jsonb);
  ar text := extract(year from now() at time zone 'Atlantic/Reykjavik')::int::text;
  dagur_i date := (now() at time zone 'Atlantic/Reykjavik')::date;
  r record; ov jsonb; nv jsonb; os jsonb; ns jsonb; v_nafn text; v_fid bigint; v_hlutar text[]; v_fjoldi int; k text;
begin
  begin
    -- 1) Ársskoðun: þrep, „í vinnslu" og lokið
    if (o -> 'arsskodun_customers') is distinct from (n -> 'arsskodun_customers') then
      select count(*) into v_fjoldi from jsonb_each(coalesce(n -> 'arsskodun_customers', '{}'::jsonb)) e
        where e.value is distinct from (o -> 'arsskodun_customers') -> e.key
          and ((e.value -> ('steps_' || ar)) is distinct from (o -> 'arsskodun_customers') -> e.key -> ('steps_' || ar)
            or (e.value ->> 'field_inspected_year') is distinct from (o -> 'arsskodun_customers') -> e.key ->> 'field_inspected_year'
            or (e.value ->> 'last_year_inspected') is distinct from (o -> 'arsskodun_customers') -> e.key ->> 'last_year_inspected');
      if v_fjoldi > 25 then
        perform public.dagbok_skra('i_vinnslu', 'fjolda', 'app_settings', 'arsskodun', null, null,
          'Fjöldabreyting í Ársskoðun: ' || v_fjoldi || ' félög fengu nýja stöðu í einu');
      elsif v_fjoldi > 0 then
        for r in select e.key, e.value from jsonb_each(coalesce(n -> 'arsskodun_customers', '{}'::jsonb)) e
                  where e.value is distinct from (o -> 'arsskodun_customers') -> e.key and jsonb_typeof(e.value) = 'object' loop
          ov := coalesce((o -> 'arsskodun_customers') -> r.key, '{}'::jsonb); nv := r.value;
          os := case when jsonb_typeof(ov -> ('steps_' || ar)) = 'object' then ov -> ('steps_' || ar) else '{}'::jsonb end;
          ns := case when jsonb_typeof(nv -> ('steps_' || ar)) = 'object' then nv -> ('steps_' || ar) else '{}'::jsonb end;
          v_hlutar := '{}';
          for k in select jsonb_object_keys(ns || os) loop
            if (ns ->> k) = 'true' and coalesce(os ->> k, '') <> 'true' then
              v_hlutar := v_hlutar || ('„' || case k when 'farid' then 'Farið' when 'uttekt' then 'Úttekt' when 'taekjalisti' then 'Tækjalisti' when 'skyrsla' then 'Skýrsla'
                                              when 'reikningur' then 'Reikningur' when 'send' then 'Sent' when 'averkstaedi' then 'Á verkstæði' else k end || '" hakað');
            elsif (os ->> k) = 'true' and coalesce(ns ->> k, '') <> 'true' then
              v_hlutar := v_hlutar || ('„' || k || '" afhakað');
            end if;
          end loop;
          if (nv ->> 'field_inspected_year') = ar and coalesce(ov ->> 'field_inspected_year', '') <> ar then v_hlutar := v_hlutar || 'sett í vinnslu (úttekt hafin)'::text; end if;
          if (nv ->> 'last_year_inspected') = ar and coalesce(ov ->> 'last_year_inspected', '') <> ar then v_hlutar := v_hlutar || ('merkt Lokið ' || ar)::text; end if;
          if (ov ->> 'last_year_inspected') = ar and coalesce(nv ->> 'last_year_inspected', '') <> ar then v_hlutar := v_hlutar || ('„Lokið ' || ar || '" tekið af'); end if;
          if cardinality(v_hlutar) > 0 then
            v_fid := case when r.key ~ '^\d+$' then r.key::bigint end;
            v_nafn := null;
            if v_fid is not null then select f.nafn into v_nafn from public.fyrirtaeki f where f.id = v_fid; end if;
            perform public.dagbok_skra('i_vinnslu', 'arsskodun', 'app_settings', r.key, v_fid, v_nafn,
              'Ársskoðun ' || coalesce(v_nafn, r.key) || ': ' || array_to_string(v_hlutar, ', '));
          end if;
        end loop;
      end if;
    end if;

    -- 2) Dagskrá (vikudagskra.jobs)
    if (o -> 'vikudagskra') is distinct from (n -> 'vikudagskra') then
      for r in
        with g as (select x ->> 'id' id, x v from jsonb_array_elements(case when jsonb_typeof(o -> 'vikudagskra' -> 'jobs') = 'array' then o -> 'vikudagskra' -> 'jobs' else '[]'::jsonb end) x),
             y as (select x ->> 'id' id, x v from jsonb_array_elements(case when jsonb_typeof(n -> 'vikudagskra' -> 'jobs') = 'array' then n -> 'vikudagskra' -> 'jobs' else '[]'::jsonb end) x)
        select coalesce(y.id, g.id) id, g.v gamla, y.v nyja from g full join y using (id)
        where g.v is null or y.v is null or (g.v ->> 'date') is distinct from (y.v ->> 'date') or (g.v ->> 'time') is distinct from (y.v ->> 'time')
        limit 25
      loop
        nv := coalesce(r.nyja, r.gamla);
        perform public.dagbok_skra('dagskra', case when r.gamla is null then 'sett' when r.nyja is null then 'tekid' else 'faert' end,
          'app_settings', r.id, null, null,
          case when r.gamla is null then 'Sett á dagskrá ' when r.nyja is null then 'Tekið af dagskrá ' else 'Fært á dagskrá ' end
            || coalesce(to_char((nullif(nv ->> 'date', ''))::date, 'DD.MM.'), '') || ' ' || coalesce(nv ->> 'time', '') || ' — ' || coalesce(nv ->> 'name', ''));
      end loop;
    end if;

    -- 3) Tilboð og þjónustusamningar (tilbod_hub)
    if (o -> 'tilbod_hub') is distinct from (n -> 'tilbod_hub') then
      for r in
        with g as (select x ->> 'id' id, x v from jsonb_array_elements(case when jsonb_typeof(o -> 'tilbod_hub') = 'array' then o -> 'tilbod_hub' else '[]'::jsonb end) x),
             y as (select x ->> 'id' id, x v from jsonb_array_elements(case when jsonb_typeof(n -> 'tilbod_hub') = 'array' then n -> 'tilbod_hub' else '[]'::jsonb end) x)
        select y.id, g.v gamla, y.v nyja from y left join g using (id) where y.v is distinct from g.v limit 25
      loop
        nv := r.nyja;
        v_nafn := nv -> 'customer' ->> 'nafn';
        v_fid := case when coalesce(nv ->> 'fid', '') ~ '^\d+$' then (nv ->> 'fid')::bigint end;
        k := coalesce(nv ->> 'type', nv ->> 'kind', 'skjal');
        k := case when k in ('slksamn', 'brksamn') then 'Þjónustusamningur' when k ilike '%samn%' then 'Samningur' when k ilike '%server%' then 'Sérverð' else 'Tilboð' end;
        if r.gamla is null then
          perform public.dagbok_skra('tilbod', 'vistad', 'app_settings', r.id, v_fid, v_nafn, k || ' vistað — ' || coalesce(v_nafn, 'óþekkt'));
        elsif coalesce(nv ->> 'sent_at', '') <> '' and coalesce(r.gamla ->> 'sent_at', '') is distinct from (nv ->> 'sent_at') then
          perform public.dagbok_skra('tilbod', 'sent', 'app_settings', r.id, v_fid, v_nafn, k || ' sent — ' || coalesce(v_nafn, 'óþekkt'));
        elsif not exists (select 1 from public.dagbok d where d.dagur = dagur_i and d.tafla = 'app_settings' and d.rod_id = r.id and d.flokkur = 'tilbod') then
          perform public.dagbok_skra('tilbod', 'breytt', 'app_settings', r.id, v_fid, v_nafn, k || ' breytt — ' || coalesce(v_nafn, 'óþekkt'));
        end if;
      end loop;
    end if;

    -- 4) Verðskrár: ein færsla á lykil og dag
    foreach k in array array['verdlistar', 'brunakerfi_verdlisti', 'company_pricing', 'vidsk_pricing'] loop
      if (o -> k) is distinct from (n -> k)
         and not exists (select 1 from public.dagbok d where d.dagur = dagur_i and d.flokkur = 'verd' and d.tafla = 'app_settings' and d.rod_id = k) then
        perform public.dagbok_skra('verd', 'verdskra', 'app_settings', k, null, null,
          'Verðskrá breytt: ' || case k when 'verdlistar' then 'verðlistar' when 'brunakerfi_verdlisti' then 'brunakerfisverðlisti'
                                        when 'company_pricing' then 'sérverð félaga' else 'sérverð viðskiptavina' end);
      end if;
    end loop;
  exception when others then raise warning 'dagbok_tr_app_settings: %', sqlerrm; end;
  return new;
end $function$;
drop trigger if exists zz_dagbok on public.app_settings;
create trigger zz_dagbok after update of settings on public.app_settings for each row execute function public.dagbok_tr_app_settings();

revoke all on function public.dagbok_tr_customer_documents() from public, anon, authenticated;
revoke all on function public.dagbok_tr_bilstjori() from public, anon, authenticated;
revoke all on function public.dagbok_tr_discount_tiers() from public, anon, authenticated;
revoke all on function public.dagbok_tr_app_settings() from public, anon, authenticated;
