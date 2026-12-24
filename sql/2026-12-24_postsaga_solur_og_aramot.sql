-- 24.12.2026 — þrjár sýnir lagaðar eftir allsherjar úttektina (Verkefnalisti, [Úttekt] f1–f3).
--
-- 1) felag_samskipti / fyrirtaeki_samskipti: bh_addr_n_bases() (er netfangið deilt?) var reiknað fyrir HVERN PÓST því
--    undirfyrirspurnin var flött út. tv_history_sites féll því á 20 s tímamörkum í hverri keyrslu frá 21.12.2026 kl. 12:00.
--    OFFSET 0 heldur undirfyrirspurninni saman: reiknað einu sinni á netfang. Mælt 24.12: > 20 s → 3,3 s, sömu raðir
--    (úrtak: 137 = 137 og 62 = 62, 0 í mismun).
-- 2) v_solur_lifandi: ÓGILD kreditnóta felldi söluna út. Nótur sem nefna tvær sölur (credit_of ≠ kredit_a, fjórar talsins) eru
--    óbreyttar: þar segir önnur heimildin rangt og Payday sker úr, svo sýnin giskar ekki.
-- 3) v_uttekt_an_reiknings_grunnur og v_verk_an_reiknings: skoðuðu aðeins árið sem er núna, svo listinn „Gleymst að rukka?"
--    tæmdist á miðnætti 31.12. Nú: árið í ár og síðustu 12 mánuðir (aldrei fyrir yfirtökuna 2026), og reikningur telst þótt
--    hann sé gefinn út eftir áramót (allt að 120 dögum eftir skýrsluna). Óbreytt útkoma þann dag sem þetta var keyrt.
--
-- KEYRT 24.12.2026. AFTURKÖLLUN: eldri skilgreiningar í innri.afrit_20261224_synir (nafn, skilgreining): create or replace view … as <skilgreining>.

create table if not exists innri.afrit_20261224_synir as
select c.relname as nafn, pg_get_viewdef(c.oid, true) as skilgreining, now() as tekid
from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in
('felag_samskipti','fyrirtaeki_samskipti','v_solur_lifandi','v_uttekt_an_reiknings_grunnur','v_verk_an_reiknings','v_uttektarplan');

-- 1 ────────────────────────────────────────────────────────────────────────────────────────────────
do $$
declare v text; d text; n text;
begin
  foreach v in array array['felag_samskipti','fyrirtaeki_samskipti'] loop
    d := pg_get_viewdef(('public.' || v)::regclass, true);
    n := replace(d, 'GROUP BY (m.addr[1])) g) a', 'GROUP BY (m.addr[1])) g OFFSET 0) a');
    if n = d then raise exception '% : mynstrið fannst ekki', v; end if;
    execute format('create or replace view public.%I as %s', v, n);
  end loop;
end $$;

-- 2 ────────────────────────────────────────────────────────────────────────────────────────────────
create or replace view public.v_solur_lifandi as
with kredit as (
  select distinct kredit_a as num from solur
  where is_credit and coalesce(kredit_a, '') <> '' and coalesce(status, '') <> 'void'
  union
  select s2.num from solur c join solur s2 on s2.id = c.credit_of
  where c.is_credit and coalesce(c.status, '') <> 'void'
)
select id, num, starfsmadur, customer_nafn, customer_id, linur, upphaed_an_vsk, vsk_upphaed, afslattur, samtals, greitt_med,
  athugasemdir, created_at, paid_at, paid_method, status, credit_of, is_credit, updated_at, invoiced_at, dk_invoice_id,
  invoice_batch_id, customer_base_id, hidden, hidden_at, krafa_sent_at, greitt_med_prev, customer_kt, krafa_note, source,
  vidskiptategund, kredit_a
from solur s
where coalesce(hidden, false) = false and coalesce(is_credit, false) = false and coalesce(status, '') <> 'void'
  and not exists (select 1 from kredit k where k.num = s.num);

-- 3 ────────────────────────────────────────────────────────────────────────────────────────────────
create or replace view public.v_uttekt_an_reiknings_grunnur as
with ar as (
  select generate_series(greatest(2026, extract(year from now() - interval '12 months')::integer), extract(year from now())::integer) as y
), skyrslur as materialized (
  select d.fyrirtaeki_id, ar.y, count(*) as fjoldi,
    max(coalesce(d.doc_date, make_date(d.year, 1, 1))) as dags,
    max(d.doc_date) as doc_dags,
    count(*) filter (where d.drive_file_id is not null or d.storage_path is not null) as med_skra,
    coalesce(max(d.doc_date), make_date(ar.y, 12, 31)) + 120 as mork          -- reikningur eftir áramót telst innan þessara marka
  from customer_documents d join ar on d.year = ar.y
  where d.doc_type = 'uttektarskyrsla' and not coalesce(d.is_duplicate, false) and d.fyrirtaeki_id is not null
  group by d.fyrirtaeki_id, ar.y
), reikn_skjal as materialized (
  select distinct d.fyrirtaeki_id, d.year as y, d.doc_date as dags
  from customer_documents d
  where d.doc_type = 'reikningur' and d.year >= (select min(y) from ar) and d.fyrirtaeki_id is not null
), sala_ar as materialized (
  select s.customer_base_id, s.customer_id, extract(year from s.created_at)::integer as y, s.created_at::date as dags
  from solur s
  where extract(year from s.created_at) >= (select min(y) from ar) and coalesce(s.status, '') <> 'void' and not coalesce(s.is_credit, false)
), stadir as materialized (
  select f.id, f.customer_base_id, f.deleted_at, nullif(regexp_replace(coalesce(f.kennitala, ''), '\D', '', 'g'), '') as kt
  from fyrirtaeki f
), rukkad as materialized (
  select distinct sk.fyrirtaeki_id, sk.y
  from skyrslur sk
  join stadir me on me.id = sk.fyrirtaeki_id
  join stadir f2 on f2.id = me.id or (f2.deleted_at is null and f2.kt = me.kt)
  where exists (select 1 from reikn_skjal r where r.fyrirtaeki_id = f2.id and (r.y = sk.y or (r.y = sk.y + 1 and r.dags <= sk.mork)))
     or exists (select 1 from sala_ar s where (s.y = sk.y or (s.y = sk.y + 1 and s.dags <= sk.mork))
                and (s.customer_id = f2.id or (f2.customer_base_id is not null and s.customer_base_id = f2.customer_base_id)))
), skodun as (
  select u.fyrirtaeki_id, ar.y, max(u.last_insp) as dags
  from uttaeki u join ar on u.last_insp >= make_date(ar.y, 1, 1) and u.last_insp < make_date(ar.y + 1, 1, 1)
  where u.fyrirtaeki_id is not null
  group by u.fyrirtaeki_id, ar.y
), stolpi as (
  select s.kt10, s.reikn_nr, s.dags, s.stada, s.upphaed
  from stolpi_reikningar s
  where s.tegund = 'reikningur' and s.stada = any (array['greitt', 'opid_vid_yfirtoku']) and s.kt10 is not null
), grunnur as (
  select distinct on (f.id) f.id as fyrirtaeki_id, f.nafn, f.kennitala, f.heimilisfang, f.postnumer, f.customer_base_id,
    sk.fjoldi as skyrslur, sk.dags as skyrsla_dags, coalesce(sk.doc_dags, so.dags) as skodun_dags,
    case when sk.doc_dags is not null then 'skyrsla' when so.dags is not null then 'taeki' else null end as skodun_heimild,
    nullif(regexp_replace(coalesce(f.kennitala, ''), '\D', '', 'g'), '') as kt_stadar,
    nullif(regexp_replace(coalesce(cb.kennitala, ''), '\D', '', 'g'), '') as kt_kunna,
    f.er_i_thjonustu, sk.med_skra as skyrslur_med_skra, sk.y
  from skyrslur sk
  join fyrirtaeki f on f.id = sk.fyrirtaeki_id and f.deleted_at is null
  left join customers_base cb on cb.id = f.customer_base_id
  left join skodun so on so.fyrirtaeki_id = f.id and so.y = sk.y
  where not exists (select 1 from rukkad r where r.fyrirtaeki_id = sk.fyrirtaeki_id and r.y = sk.y)
  order by f.id, sk.y desc
)
select g.fyrirtaeki_id, g.nafn, g.kennitala, g.heimilisfang, g.postnumer, g.customer_base_id, g.skyrslur, g.skyrsla_dags,
  g.skodun_dags, g.skodun_heimild, vb.id as vinnublad_id, vb.manudur as vinnublad_manudur, vb.dagsetning as vinnublad_dags,
  vb.stada as vinnublad_stada, sp.reikn_nr as stolpi_nr, sp.dags as stolpi_dags, sp.stada as stolpi_stada, sp.upphaed as stolpi_upphaed,
  sl.reikn_nr as stolpi_sidast_nr, sl.dags as stolpi_sidast_dags, sl.stada as stolpi_sidast_stada, sl.upphaed as stolpi_sidast_upphaed,
  g.er_i_thjonustu, g.skyrslur_med_skra,
  coalesce(sp.reikn_nr is null and g.skodun_dags >= '2026-01-01'::date and g.skodun_dags < '2026-05-01'::date, false) as fyrri_eigendur,
  g.y as ar
from grunnur g
left join lateral (
  select v.id, v.manudur, v.dagsetning, v.stada from sara_yfirferd v
  where v.fyrirtaeki_id = g.fyrirtaeki_id
     or (g.kt_stadar is not null and nullif(regexp_replace(coalesce(v.kennitala, ''), '\D', '', 'g'), '') = g.kt_stadar)
  order by v.created_at desc limit 1) vb on true
left join lateral (
  select s.reikn_nr, s.dags, s.stada, s.upphaed from stolpi s
  where s.kt10 = any (array[g.kt_stadar, g.kt_kunna]) and s.dags >= make_date(g.y, 1, 1)
    and (g.skodun_dags is null or s.dags >= g.skodun_dags - 14)
  order by s.dags desc limit 1) sp on true
left join lateral (
  select s.reikn_nr, s.dags, s.stada, s.upphaed from stolpi s
  where s.kt10 = any (array[g.kt_stadar, g.kt_kunna])
  order by s.dags desc limit 1) sl on true;

-- Reikningur telst fyrir skýrsluárið, eða eftir áramót innan 120 daga frá skoðunarmánuði.
create or replace view public.v_verk_an_reiknings as
select f.id as fyrirtaeki_id, f.nafn, f.kennitala, f.heimilisfang, r.report_year as ar, r.inspect_month as manudur, r.total_devices as taeki
from arsskodun_report_facts r
join fyrirtaeki f on f.id = r.fyrirtaeki_id
where r.report_year::numeric >= extract(year from current_date) - 1
  and (r.report_year > 2026 or (r.report_year = 2026 and coalesce(r.inspect_month::integer, 0) >= 5))
  and not exists (
    select 1 from solur s
    where coalesce(s.status, '') <> all (array['void', 'draft', 'drog']) and coalesce(s.is_credit, false) = false
      and (s.customer_base_id = f.customer_base_id
           or regexp_replace(coalesce(s.customer_kt, ''), '\D', '', 'g') = regexp_replace(coalesce(f.kennitala, ''), '\D', '', 'g'))
      and (extract(year from s.created_at) = r.report_year::numeric
           or (extract(year from s.created_at) = r.report_year::numeric + 1
               and s.created_at < (make_date(r.report_year::integer, greatest(1, least(12, coalesce(r.inspect_month::integer, 12))), 1) + interval '1 month' + interval '120 days'))))
  and not exists (
    select 1 from stolpi_reikningar st
    where st.kt10 = regexp_replace(coalesce(f.kennitala, ''), '\D', '', 'g')
      and extract(year from st.dags) = r.report_year::numeric and coalesce(st.tegund, '') <> 'kredit');

-- v_uttektarplan: „fyrri eigendur" gildir aðeins fyrir árið sem áætlunin er fyrir (grunnurinn nær nú yfir tvö ár).
do $$
declare d text; n text;
begin
  d := pg_get_viewdef('public.v_uttektarplan'::regclass, true);
  n := regexp_replace(d, 'FROM v_uttekt_an_reiknings_grunnur u\s+WHERE u\.fyrri_eigendur', 'FROM v_uttekt_an_reiknings_grunnur u CROSS JOIN fastar WHERE u.fyrri_eigendur AND u.ar = fastar.iar');
  if n = d then raise exception 'v_uttektarplan: mynstrið fannst ekki'; end if;
  execute 'create or replace view public.v_uttektarplan as ' || n;
end $$;
