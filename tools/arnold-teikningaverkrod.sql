-- Lesaðgerð. Veldu sveitarfélag eða settu póstnúmer í forgangsröð.
-- Tóm póstnúmer ásamt NULL sveitarfélagi sýna landið allt.
-- Póstsvæði samkvæmt https://posturinn.is/einstaklingar/ymsar-upplysingar/verdskra/svaedaskipting-postnumera/
with stillingar as (
  select 'Hafnarfjörður'::text as sveitarfelag, array[]::int[] as postnumer,
         array[]::bigint[] as i_eftirfylgni, 8 as hamark
),
postssvaedi(sveitarfelag, postnumer) as (
  values
    ('Hafnarfjörður', array[221, 220]),
    ('Garðabær', array[210, 212, 225]),
    ('Reykjavík', array(select generate_series(101, 116)) || array[161, 162]),
    ('Kópavogur', array(select generate_series(200, 206))),
    ('Seltjarnarnes', array[170]),
    ('Mosfellsbær', array[270, 271, 276]),
    ('Reykjanesbær', array[230, 260, 262, 232, 233, 235]),
    ('Akranes', array[300, 301]),
    ('Hveragerði', array[810]),
    ('Selfoss', array(select generate_series(800, 806)))
),
leitarsvaedi as (
  select sveitarfelag, postnumer from postssvaedi
  union all
  values ('Keflavík', array[230]), ('Njarðvík', array[260])
),
valin as (
  select s.hamark, s.i_eftirfylgni,
         case when cardinality(s.postnumer) > 0 then s.postnumer else p.postnumer end as postnumer,
         s.sveitarfelag is null and cardinality(s.postnumer) = 0 as allt_land
    from stillingar s
    left join leitarsvaedi p on lower(p.sveitarfelag) = lower(trim(s.sveitarfelag))
),
stadir as (
  select v.id, v.nafn, trim(v.heimilisfang) as heimilisfang, v.skyrsla,
         ((regexp_match(trim(v.heimilisfang), '[,[:space:]]([1-9][0-9]{2})([[:space:]]+[^[:digit:]]|$)'))[1])::int as postnumer
    from v_heilleiki_kunnaskra_radir v
),
myndir as (
  select s.*,
         count(*) filter (where nullif(trim(h->>'image_url'), '') is not null) as haedir_med_mynd,
         count(*) filter (where h->>'image_url' like 'https://osfdzskyvisifcwyjkuk.supabase.co/storage/v1/object/%') as haedir_i_geymslu,
         count(*) filter (where nullif(trim(h->>'image_url'), '') is null) as haedir_an_myndar
    from stadir s
    left join teikning_bord t on t.company_id = s.id
    left join lateral jsonb_array_elements(
      case when jsonb_typeof(t.haedir) = 'array' and t.haedir <> '[]'::jsonb then t.haedir
           else jsonb_build_array(jsonb_build_object('image_url', t.image_url)) end
    ) h on true
   group by s.id, s.nafn, s.heimilisfang, s.postnumer, s.skyrsla
),
verk as (
  select m.*,
         case
           when haedir_med_mynd = 0 then 'teikningu_vantar'
           when haedir_i_geymslu < haedir_med_mynd then 'flytja_mynd_i_geymslu'
           when haedir_an_myndar > 0 then 'mynd_vantar_a_haed'
         end as stada
    from myndir m
)
select v.postnumer, p.sveitarfelag as postsvaedi, v.id as fyrirtaeki_id, v.nafn, v.heimilisfang, v.stada,
       v.haedir_med_mynd, v.haedir_i_geymslu, v.haedir_an_myndar, v.skyrsla as skyrsla_til
  from verk v cross join valin s
  left join postssvaedi p on v.postnumer = any(p.postnumer)
 where v.stada is not null
   and not (v.id = any(s.i_eftirfylgni))
   and (s.allt_land or v.postnumer = any(s.postnumer))
 order by array_position(s.postnumer, v.postnumer) nulls last,
          v.postnumer nulls last, coalesce(v.skyrsla, false), v.id
 limit (select hamark from stillingar);
