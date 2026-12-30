-- 2026-12-09 · Handvirkur skoðunarmánuður brunakerfis hélst ekki 'handvirkt'.
-- Villan: thjonusta_setja(…, 'brunavidvorunarkerfi', m, handvirkt=true) skráði 'handvirkt' en skrifaði svo
-- inspect_month í brunakerfi_customers-blobbið ÁN inspect_month_manual. Kveikjan trg_thjonusta_fra_blob sá
-- breyttan mánuð og kallaði thjonusta_manudur_skra(..., false, 'blob') sem færði heimildina aftur í 'innflutt_blob'
-- (mælt á 1996 og 1997 09.12.2026). Sama gerðist þegar mánuður var valinn í appinu (147 glugginn, 470 prófíllinn).
-- Lagfæring: (1) kveikjan les inspect_month_manual fyrir brunakerfi eins og fyrir slökkvitæki og bregst við breytingu
-- á því; (2) bergmálsvörn í báðum greinum: vanti manual-lykilinn, mánuðurinn sé óbreyttur og heimildin 'handvirkt'
-- er ekkert gert; (3) thjonusta_setja skrifar inspect_month_manual í brunakerfi-blobbið.
-- Afturköllun: neðst í skránni (fyrri skilgreiningar orðrétt).

CREATE OR REPLACE FUNCTION public.thjonusta_fra_blob()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; o jsonb; n jsonb; m int;
begin
  o := coalesce(OLD.settings->'arsskodun_customers','{}'::jsonb); n := coalesce(NEW.settings->'arsskodun_customers','{}'::jsonb);
  if o is distinct from n then
    for r in
      select e.key::bigint fid, e.value->>'inspect_month' nm, (e.value->'inspect_month_manual' = 'true'::jsonb) nman, (e.value ? 'inspect_month_manual') hefur
      from jsonb_each(n) e
      where e.key ~ '^\d+$' and jsonb_typeof(e.value)='object'
        and (e.value->'inspect_month' is distinct from o->e.key->'inspect_month' or e.value->'inspect_month_manual' is distinct from o->e.key->'inspect_month_manual')
        and exists (select 1 from fyrirtaeki f where f.id = e.key::bigint)
    loop
      m := case when r.nm ~ '^\d+$' and r.nm::int between 1 and 12 then r.nm::int end;
      if not r.hefur and exists (select 1 from thjonusta t where t.fyrirtaeki_id = r.fid and t.kerfi = 'slokkvitaeki'
                                 and t.manudur_heimild = 'handvirkt' and t.manudur is not distinct from m) then continue; end if;
      perform thjonusta_manudur_skra(r.fid, 'slokkvitaeki', m, r.nman, 'blob', 'kveikja app_settings');
    end loop;
  end if;
  o := coalesce(OLD.settings->'brunakerfi_customers','{}'::jsonb); n := coalesce(NEW.settings->'brunakerfi_customers','{}'::jsonb);
  if o is distinct from n then
    for r in select e.key::bigint fid from jsonb_each(n) e where e.key ~ '^\d+$' and not (o ? e.key) and exists (select 1 from fyrirtaeki f where f.id = e.key::bigint) loop
      insert into thjonusta (fyrirtaeki_id, kerfi, i_thjonustu, fra, uppruni, uppfaert_af) values (r.fid, 'brunavidvorunarkerfi', true, current_date, 'kveikja app_settings', 'kveikja')
      on conflict (fyrirtaeki_id, kerfi) do update set i_thjonustu = true, til = null, uppfaert_at = now(), uppfaert_af = 'kveikja app_settings' where not thjonusta.i_thjonustu;
    end loop;
    for r in select e.key::bigint fid from jsonb_each(o) e where e.key ~ '^\d+$' and not (n ? e.key) loop
      update thjonusta set i_thjonustu = false, til = current_date, uppfaert_at = now(), uppfaert_af = 'kveikja app_settings' where fyrirtaeki_id = r.fid and kerfi = 'brunavidvorunarkerfi' and i_thjonustu;
    end loop;
    for r in select e.key::bigint fid, e.value->>'inspect_month' nm, (e.value->'inspect_month_manual' = 'true'::jsonb) nman, (e.value ? 'inspect_month_manual') hefur
             from jsonb_each(n) e
             where e.key ~ '^\d+$' and jsonb_typeof(e.value)='object'
               and (e.value->'inspect_month' is distinct from o->e.key->'inspect_month' or e.value->'inspect_month_manual' is distinct from o->e.key->'inspect_month_manual')
               and exists (select 1 from fyrirtaeki f where f.id = e.key::bigint) loop
      m := case when r.nm ~ '^\d+$' and r.nm::int between 1 and 12 then r.nm::int end;
      if not r.hefur and exists (select 1 from thjonusta t where t.fyrirtaeki_id = r.fid and t.kerfi = 'brunavidvorunarkerfi'
                                 and t.manudur_heimild = 'handvirkt' and t.manudur is not distinct from m) then continue; end if;
      perform thjonusta_manudur_skra(r.fid, 'brunavidvorunarkerfi', m, coalesce(r.nman,false), 'blob', 'kveikja app_settings');
    end loop;
  end if;
  return NEW;
exception when others then
  return NEW;
end $function$;

CREATE OR REPLACE FUNCTION public.thjonusta_setja(p_fid bigint, p_kerfi text, p_i_thjonustu boolean DEFAULT NULL::boolean, p_manudur integer DEFAULT NULL::integer, p_handvirkt boolean DEFAULT NULL::boolean, p_af text DEFAULT NULL::text, p_athugasemd text DEFAULT NULL::text)
 RETURNS thjonusta
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r thjonusta; fyrri boolean; af text := coalesce(p_af, current_user); sid smallint; sjalfgefid boolean;
begin
  if not exists (select 1 from kerfi where kodi = p_kerfi) then raise exception 'óþekkt kerfi: %', p_kerfi; end if;
  select min(id) into sid from app_settings;
  select i_thjonustu into fyrri from thjonusta where fyrirtaeki_id = p_fid and kerfi = p_kerfi;
  select case when p_kerfi = 'slokkvitaeki' then coalesce(f.er_i_thjonustu,false) and f.deleted_at is null else false end
    into sjalfgefid from fyrirtaeki f where f.id = p_fid;
  insert into thjonusta (fyrirtaeki_id, kerfi, i_thjonustu, fra, athugasemd, uppruni, uppfaert_af)
  values (p_fid, p_kerfi, coalesce(p_i_thjonustu, sjalfgefid, false), case when coalesce(p_i_thjonustu, sjalfgefid, false) then current_date end, p_athugasemd, 'thjonusta_setja', af)
  on conflict (fyrirtaeki_id, kerfi) do update set
    i_thjonustu = coalesce(p_i_thjonustu, thjonusta.i_thjonustu),
    fra = case when p_i_thjonustu and not thjonusta.i_thjonustu then current_date else thjonusta.fra end,
    til = case when p_i_thjonustu is false then current_date when p_i_thjonustu then null else thjonusta.til end,
    athugasemd = coalesce(p_athugasemd, thjonusta.athugasemd),
    uppfaert_at = now(), uppfaert_af = af;
  if p_i_thjonustu is not null and fyrri is distinct from p_i_thjonustu then
    insert into stadur_atburdir (fyrirtaeki_id, kerfi, tegund, dags, ar, heimild, heimild_tafla, heimild_id, skrad_af)
    values (p_fid, p_kerfi, case when p_i_thjonustu then 'thjonusta_byrjar' else 'thjonusta_haettir' end, current_date, extract(year from current_date)::int,
            'handvirkt', 'thjonusta', p_fid||':'||p_kerfi||':'||current_date::text, af)
    on conflict do nothing;
    if p_kerfi = 'slokkvitaeki' then
      update fyrirtaeki set er_i_thjonustu = p_i_thjonustu where id = p_fid and er_i_thjonustu is distinct from p_i_thjonustu;
    elsif p_kerfi = 'brunavidvorunarkerfi' then
      if p_i_thjonustu then
        update app_settings set settings = jsonb_set(settings, array['brunakerfi_customers', p_fid::text],
          coalesce(settings->'brunakerfi_customers'->(p_fid::text), jsonb_build_object('co_id', p_fid)), true)
        where id = sid and not (coalesce(settings->'brunakerfi_customers','{}'::jsonb) ? p_fid::text);
      else
        update app_settings set settings = jsonb_set(settings, array['brunakerfi_customers'], (settings->'brunakerfi_customers') - p_fid::text)
        where id = sid and (coalesce(settings->'brunakerfi_customers','{}'::jsonb) ? p_fid::text);
      end if;
    end if;
  end if;
  if p_manudur is not null or p_handvirkt is not null then
    perform thjonusta_manudur_skra(p_fid, p_kerfi, p_manudur, coalesce(p_handvirkt, false),
                                   case when coalesce(p_handvirkt,false) then 'handvirkt' else 'blob' end, af);
    if p_kerfi = 'slokkvitaeki' then
      update app_settings set settings = jsonb_set(settings, array['arsskodun_customers', p_fid::text],
        coalesce(case when jsonb_typeof(settings->'arsskodun_customers'->(p_fid::text))='object' then settings->'arsskodun_customers'->(p_fid::text) end, jsonb_build_object('co_id', p_fid))
        || jsonb_build_object('inspect_month', coalesce(p_manudur,0), 'inspect_month_manual', (coalesce(p_handvirkt,false) and p_manudur is not null)), true)
      where id = sid;
    elsif p_kerfi = 'brunavidvorunarkerfi' then
      update app_settings set settings = jsonb_set(settings, array['brunakerfi_customers', p_fid::text],
        coalesce(case when jsonb_typeof(settings->'brunakerfi_customers'->(p_fid::text))='object' then settings->'brunakerfi_customers'->(p_fid::text) end, jsonb_build_object('co_id', p_fid))
        || jsonb_build_object('inspect_month', p_manudur, 'inspect_month_manual', (coalesce(p_handvirkt,false) and p_manudur is not null)), true)
      where id = sid;
    end if;
  end if;
  select * into r from thjonusta where fyrirtaeki_id = p_fid and kerfi = p_kerfi;
  return r;
end $function$;

-- ── Afturköllun ─────────────────────────────────────────────────────────────────────────────────────────────
-- Fyrri útgáfa var eins nema þrennt, og afturköllun er að setja það aftur:
-- (a) thjonusta_fra_blob, slökkvitækjagrein: engin bergmálsvörn (línan `if not r.hefur and exists (...) then continue`),
--     og nman las `coalesce((e.value->>'inspect_month_manual')::boolean,false)`.
-- (b) thjonusta_fra_blob, brunakerfisgrein: lykkjan brást aðeins við breyttu inspect_month og kallaði
--     thjonusta_manudur_skra(r.fid, 'brunavidvorunarkerfi', <mánuður>, false, 'blob', 'kveikja app_settings').
-- (c) thjonusta_setja, brunakerfisgrein: `|| jsonb_build_object('inspect_month', p_manudur)` án inspect_month_manual.
-- Prófað 09.12.2026 í afturkallaðri færslu á fyrirtæki 1996: bergmál án merkis (12/handvirkt helst), thjonusta_setja
-- handvirkt (11/handvirkt, blobb ber merkið), prófílval (3/handvirkt), skjalainnflutningur (5/blob).
