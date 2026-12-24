-- 24.12.2026 — tvær sýnir sem féllu á tímamörkum (10 og 19 sinnum á sólarhring) fá sama svar hraðar.
--
-- 1) v_thjonusta_stada: `o.id::text = cd.dup_of::text` bar saman tvo bigint-dálka sem texta, svo aðallykillinn nýttist ekki og
--    customer_documents var lesin í heild 1.882 sinnum. Mælt: 5,1 s → 0,05 s, 1.427 = 1.427 raðir, 0 í mismun.
-- 2) v_vorur_selt: solulina_vara() keyrði nokkrum sinnum á hverja sölulínu. OFFSET 0 heldur undirfyrirspurninni saman.
--    Mælt: 1,73 s → 0,63 s, 80 = 80 raðir, 0 í mismun. ATH: security_invoker verður að fylgja (create or replace núllstillir það).
--
-- KEYRT 24.12.2026. AFTURKÖLLUN: eldri skilgreiningar í innri.afrit_20261224_synir (nafn, skilgreining).

insert into innri.afrit_20261224_synir (nafn, skilgreining, tekid)
select c.relname, pg_get_viewdef(c.oid, true), now() from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relname in ('v_thjonusta_stada', 'v_vorur_selt');

do $$ declare d text := pg_get_viewdef('public.v_thjonusta_stada'::regclass, true); n text;
begin
  n := replace(d, 'o.id::text = cd.dup_of::text', 'o.id = cd.dup_of');
  if n = d then raise exception 'v_thjonusta_stada: mynstrið fannst ekki'; end if;
  execute 'create or replace view public.v_thjonusta_stada as ' || n;
end $$;

do $$ declare d text := pg_get_viewdef('public.v_vorur_selt'::regclass, true); n text;
begin
  n := replace(d, 'solulina_magn(l.value) AS q) x', 'solulina_magn(l.value) AS q OFFSET 0) x');
  if n = d then raise exception 'v_vorur_selt: mynstrið fannst ekki'; end if;
  execute 'create or replace view public.v_vorur_selt with (security_invoker = on) as ' || n;
end $$;
