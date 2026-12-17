-- 16.12.2026: tæki með stöðuna 'onytt' (dæmt ónýtt) telst ekki með í tækjatölum, sama og 'urelt'.
-- Sýnirnar tvær sem Rekstrarfélög, Þjónustuverkstæðið, Þjónustuborðið og gáttin telja úr.
-- Afturköllun: keyra sömu skipanir án línanna sem nefna 'onytt'.

create or replace view public.v_uttaeki_fid_rollup as
select fyrirtaeki_id,
       (count(*))::integer as units,
       (count(*) filter (where type ~* '(l[eé]ttv|abf|fro[dð])' or type ~* '(duft|abc|pfc)' or type ~* '(co2|co₂|kols[yý]r)'))::integer as slt,
       (count(*) filter (where type ~* '(brunaslang|brunasl[öo]ng|hose)'))::integer as bsl,
       (count(*) filter (where type ~* '(reykskynj|smoke)'))::integer as rs,
       (count(*) filter (where type is null or not (type ~* '(l[eé]ttv|abf|fro[dð])' or type ~* '(duft|abc|pfc)' or type ~* '(co2|co₂|kols[yý]r)'
                                                    or type ~* '(brunaslang|brunasl[öo]ng|hose)' or type ~* '(reykskynj|smoke)')))::integer as other_units
  from public.uttaeki
 where fyrirtaeki_id is not null
   and status is distinct from 'urelt'
   and status is distinct from 'onytt'
 group by fyrirtaeki_id;

create or replace view public.v_uttaeki_i_notkun with (security_invoker = true) as
select distinct client, fyrirtaeki_id
  from public.uttaeki
 where status is distinct from 'urelt'
   and status is distinct from 'onytt'
   and status is not null;
