-- ============================================================================
-- STILLINGASAGAN — geyma aðeins færsluna sem breyttist, ekki allan lykilinn
-- (Verkefnalisti 1e6c75eb: „Helmingur gagnagrunnsins er gamlar útgáfur af einni stillingaröð")
--
-- MÆLT 27.12.2026
--   audit_vernd = 1.021 MB, þar af app_settings 898 MB (24.325 raðir).
--   Síðustu 7 dagar: 720 raðir = 50,5 MB. Fjórir lyklar eiga nær allt: company_attachments (958 kB í hvert
--   sinn), arsskodun_customers (805 kB), co_bygging_mynd (344 kB), inspection_trips (306 kB).
--
-- ÁSTÆÐAN
--   Breytingin 05.08.2026 geymir aðeins þá LYKLA sem breyttust. En þessir fjórir lyklar eru hver um sig
--   hlutur með 570–810 færslum (ein á félag). Breytist eitt félag var allur lykillinn afritaður.
--
-- LAUSNIN
--   Sé lykillinn hlutur bæði fyrir og eftir geymist aðeins það sem breyttist INNI í honum:
--     "undirlyklar": { "<lykill>": { "gamalt": { "<færsla>": <gamla gildið> },   -- breytt eða eydd færsla
--                                    "fjarlaegja": ["<færsla>"] } }                -- var ekki til áður
--   Allt annað (strengir, fylki, tegundarskipti, nýir og eyddir lyklar) er skráð nákvæmlega eins og áður í
--   "settings" og "fjarlaegja". Aðrar töflur eru ósnertar. Engri eldri röð er breytt.
--
--   Verndin er óbreytt: audit_settings_endurgera(id) skilar sömu stillingum og áður, stafrétt, líka þvert á
--   gamlar og nýjar raðir. Prófið er í sql/prof/audit_vernd_undirlyklar.prof.sql.
--
-- AFTURKÖLLUN
--   Guard: keyra create-skipunina úr sql/2026-08-05_audit_vernd_diff.sql (með 'fjarlaegja', sjá _thjoppun.sql).
--   audit_settings_endurgera og app_settings_endurheimta á EKKI að afturkalla: raðir í nýja sniðinu þurfa þær.
-- ============================================================================

create or replace function public.audit_settings_endurgera(p_id bigint)
returns jsonb
language plpgsql
stable
as $function$
declare
  state jsonb;
  r record;
  u record;
  rm text[];
begin
  select settings into state from app_settings where id = 1;

  for r in
    select id, old_row from audit_vernd
    where table_name = 'app_settings' and id >= p_id
    order by id desc
  loop
    -- Heilt gamalt afrit → þetta ER ástandið sem beðið var um.
    if (r.old_row ? 'settings') and (r.old_row->>'audit_form') is null then
      if r.id = p_id then return r.old_row->'settings'; end if;
      state := r.old_row->'settings';
      continue;
    end if;

    select coalesce(array_agg(v), '{}'::text[]) into rm
      from jsonb_array_elements_text(coalesce(r.old_row->'fjarlaegja', '[]'::jsonb)) v;

    state := (state - rm) || coalesce(r.old_row->'settings', '{}'::jsonb);

    -- Snið frá 27.12.2026: aðeins það sem breyttist inni í lyklinum.
    for u in select key, value from jsonb_each(coalesce(r.old_row->'undirlyklar', '{}'::jsonb)) loop
      select coalesce(array_agg(v), '{}'::text[]) into rm
        from jsonb_array_elements_text(coalesce(u.value->'fjarlaegja', '[]'::jsonb)) v;
      state := jsonb_set(state, array[u.key],
        ((case when jsonb_typeof(state->u.key) = 'object' then state->u.key else '{}'::jsonb end) - rm)
          || coalesce(u.value->'gamalt', '{}'::jsonb), true);
    end loop;
  end loop;

  return state;
end
$function$;

create or replace function public.audit_vernd_guard()
returns trigger
language plpgsql
security definer
as $function$
declare
  payload jsonb;
  v_id text;
begin
  if TG_TABLE_NAME = 'app_settings' and TG_OP = 'UPDATE' then
    v_id := OLD.id::text;
    -- jsonb_each + join: hver lykill er tekinn upp EINU sinni. (Áður var allur blobbinn afritaður einu sinni
    -- fyrir hvern af 93 lyklunum, um 0,3 sek á hverja vistun.)
    with breytt as materialized (
      select coalesce(a.key, b.key) as lykill, a.value as gamalt, b.value as nytt,
             a.key is not null as var_til,
             coalesce(jsonb_typeof(a.value) = 'object' and jsonb_typeof(b.value) = 'object', false) as djupt
      from jsonb_each(coalesce(OLD.settings, '{}'::jsonb)) a
      full join jsonb_each(coalesce(NEW.settings, '{}'::jsonb)) b on a.key = b.key
      where a.value is distinct from b.value
    )
    select jsonb_build_object(
      'id', OLD.id,
      'audit_form', 'breyttir_lyklar',
      'settings',   coalesce((select jsonb_object_agg(lykill, gamalt) from breytt where var_til and not djupt), '{}'::jsonb),
      'fjarlaegja', coalesce((select jsonb_agg(lykill) from breytt where not var_til), '[]'::jsonb),
      'undirlyklar', coalesce((
        select jsonb_object_agg(s.lykill, m.munur)
        from breytt s
        cross join lateral (
          select jsonb_build_object(
            'gamalt',     coalesce(jsonb_object_agg(x.key, x.value) filter (where x.key is not null), '{}'::jsonb),
            'fjarlaegja', coalesce(jsonb_agg(y.key) filter (where x.key is null), '[]'::jsonb)) as munur
          from jsonb_each(s.gamalt) x
          full join jsonb_each(s.nytt) y on x.key = y.key
          where x.value is distinct from y.value
        ) m
        where s.djupt), '{}'::jsonb)
    ) into payload;
  else
    payload := to_jsonb(OLD);
    v_id := payload->>'id';
  end if;

  insert into audit_vernd (table_name, op, row_id, old_row)
  values (TG_TABLE_NAME, TG_OP, v_id, payload);

  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end
$function$;

-- „Taka til baka" á Sögu stillinga. Áður fór ALLUR lykillinn aftur í gamla stöðu; í nýja sniðinu fara aðeins þær
-- færslur sem línan nefnir, svo viðhengi annarra félaga spólast ekki aftur með.
create or replace function public.app_settings_endurheimta(p_id bigint, p_key text)
returns jsonb
language plpgsql
security definer
as $function$
declare
  gamalt jsonb;
  fannst boolean;
  u jsonb;
  rm text[];
begin
  select old_row->'undirlyklar'->p_key into u from audit_vernd where id = p_id and table_name = 'app_settings';
  if u is not null then
    select coalesce(array_agg(v), '{}'::text[]) into rm
      from jsonb_array_elements_text(coalesce(u->'fjarlaegja', '[]'::jsonb)) v;
    update app_settings
       set settings = jsonb_set(coalesce(settings, '{}'::jsonb), array[p_key],
             ((case when jsonb_typeof(settings->p_key) = 'object' then settings->p_key else '{}'::jsonb end) - rm)
               || coalesce(u->'gamalt', '{}'::jsonb), true),
           updated_at = now()
     where id = 1;
    return jsonb_build_object('ok', true, 'lykill', p_key, 'var_til', true,
      'faerslur', cardinality(rm) + (select count(*) from jsonb_object_keys(coalesce(u->'gamalt', '{}'::jsonb))));
  end if;

  gamalt := public.audit_settings_endurgera(p_id);
  fannst := (gamalt ? p_key);
  if fannst then
    update app_settings set settings = jsonb_set(coalesce(settings,'{}'::jsonb), array[p_key], gamalt->p_key, true),
                            updated_at = now() where id = 1;
  else
    -- Lykillinn var EKKI til á þeim tíma → endurheimt = fjarlægja hann.
    update app_settings set settings = coalesce(settings,'{}'::jsonb) - p_key,
                            updated_at = now() where id = 1;
  end if;
  return jsonb_build_object('ok', true, 'lykill', p_key, 'var_til', fannst);
end $function$;
