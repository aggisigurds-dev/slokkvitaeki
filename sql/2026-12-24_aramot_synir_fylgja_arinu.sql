-- 24.12.2026 — ÁRAMÓT: v_thjonustu_tolur, v_kerfi_kort og app_leidsogn() voru föst á árinu 2026. KEYRT (migration aramot_synir_fylgja_arinu_20261224).
-- 1. janúar hefðu talnakortin á Fyrirtæki í þjónustu sagt „Búið 2027" og sýnt tölu 2026, og skýrslur ársins 2027 dottið úr Leiðsögn hubbsins.
-- Dálkaheitin buid_2026 / eftir_2026 / r26 / i26 standa vegna lesaranna; þau þýða nú líðandi ár og dálkurinn `ar` segir hvaða ár það er.
-- Mælt á eftir: 589 í ársskoðun, 514 búin, 75 eftir, ar = 2026 (óbreytt í dag). Lesréttindi óbreytt.
-- Afturköllun: skilgreiningarnar eins og þær voru eru í innri.afrit_20261224_synir (nafn, skilgreining):
--   create or replace view public.v_thjonustu_tolur as <skilgreining>   (fyrst drop view, því dálkurinn `ar` bættist við)
do $$
declare d text; n int;
  ar constant text := '(EXTRACT(year FROM (now() AT TIME ZONE ''Atlantic/Reykjavik'')))::integer';
begin
  d := pg_get_viewdef('public.v_thjonustu_tolur'::regclass);
  if d ~ 'report_year (<=|=) 2026' then
    d := replace(replace(d, 's.report_year <= 2026', 's.report_year <= ' || ar), 's.report_year = 2026', 's.report_year = ' || ar);
    d := regexp_replace(d, 'engin_skyrsla_2023_2026\s+FROM b;\s*$', 'engin_skyrsla_2023_2026, ' || ar || ' AS ar FROM b');
    execute 'create or replace view public.v_thjonustu_tolur as ' || d;
  end if;
  d := rtrim(trim(pg_get_viewdef('public.v_kerfi_kort'::regclass)), ';');
  select count(*) into n from regexp_matches(d, 'customer_documents\.year = 2026', 'g');
  if n = 2 then execute 'create or replace view public.v_kerfi_kort as ' || replace(d, 'customer_documents.year = 2026', 'customer_documents.year = ' || ar); end if;
  d := pg_get_functiondef('public.app_leidsogn()'::regprocedure);
  if position('cd.year between 2015 and 2026' in d) > 0 then
    d := replace(d, 'cd.year between 2015 and 2026', 'cd.year between 2015 and ' || ar);
    d := replace(d, 'when last_year<=2023 then ''red'' when last_year=2024 then ''orange'' when last_year=2025 then ''yellow''',
      'when last_year<=' || ar || '-3 then ''red'' when last_year=' || ar || '-2 then ''orange'' when last_year=' || ar || '-1 then ''yellow''');
    execute d;
  end if;
end $$;
