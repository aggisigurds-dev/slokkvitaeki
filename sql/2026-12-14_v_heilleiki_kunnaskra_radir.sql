-- Heilleiki kúnnaskrár: ein röð per fyrirtæki í þjónustu, svo Yfirsýn geti opnað
-- listann „hverjir vantar þetta atriði" (Agnar 14.12.2026, Klára-lagið).
--
-- Áður var aðeins v_heilleiki_kunnaskra (einn samanburður). Sama rökfræði er
-- hér per röð; talningin er nú SELECT af þessari sýn svo stikurnar og listinn
-- geti ekki rekist í sundur.
--
-- AÐEINS boolean + id/nafn/heimilisfang. Engin kennitala, engin netföng.
--
-- LEIÐRÉTT 17.12.2026 (mælt af elon-musk): `has_reikningur` taldi fyrirtæki
-- „með reikning" um leið og EINHVER reikningur var til á v_stadur_stada-röðinni,
-- óháð ári — `reikningur_nr` er „nýjasti þekkti reikningur hvaða árs sem er",
-- ekki „reikningur fyrir yfirstandandi skoðunarár". Þrjú fyrirtæki (270
-- Hljóðfærahúsið, 381 Klúbburinn Geysir, 612 Aðalskoðun Skemmuvegur) töldust
-- ranglega hafa reikning af gömlum 2025-reikningi einum saman. Nú krefst
-- `has_reikningur` þess að reikningsárið sé EKKI eldra en skýrsluárið (sé
-- skýrsla til), eða — sé engin skýrsla — ekki eldra en yfirstandandi ár.
-- Þessi lota (elon-musk, Bash/Read/Grep/Glob — ekkert Supabase-tól tiltækt)
-- gat ekki sjálf keyrt mælinguna fyrir/eftir í Supabase; næsta lota með
-- Supabase-tólið á að mæla talningu `has_reikningur` fyrir og eftir áður en
-- þetta er talið staðfest (beðið: nálægt 3, ekki stórfellt frávik frá 532/654).

create or replace view public.v_heilleiki_kunnaskra_radir as
 with base as (
         select f.id,
            f.nafn,
            f.heimilisfang,
            lower(regexp_replace(COALESCE(f.heimilisfang, ''::text), '\s+'::text, ' '::text, 'g'::text)) as h,
            COALESCE(f.netfang, ''::text) <> ''::text as netfang,
            COALESCE(f.simi, ''::text) <> ''::text or COALESCE(f.farsimi, ''::text) <> ''::text as simi,
            COALESCE(f.heimilisfang, ''::text) <> ''::text as has_heimilisfang
           from fyrirtaeki f
          where f.deleted_at is null and f.er_i_thjonustu
        ), st as (
         select v_stadur_stada.fyrirtaeki_id,
            v_stadur_stada.skyrsla_ar is not null as has_skyrsla,
            v_stadur_stada.reikningur_nr is not null
              and coalesce(v_stadur_stada.reikningur_ar, 0)
                  >= coalesce(v_stadur_stada.skyrsla_ar, extract(year from current_date)::int) as has_reikningur,
            v_stadur_stada.par_klarad_ar is not null as has_par,
            v_stadur_stada.skyrsla_taeki is not null and v_stadur_stada.reikningur_taeki is not null and v_stadur_stada.taeki_count is not null and v_stadur_stada.skyrsla_taeki = v_stadur_stada.reikningur_taeki and v_stadur_stada.reikningur_taeki = v_stadur_stada.taeki_count and v_stadur_stada.taeki_count > 0 as has_srt,
            v_stadur_stada.taeki_count > 0 as has_taeki,
            v_stadur_stada.i_gatt,
            v_stadur_stada.samskipti_postar > 0 as has_samskipti,
            v_stadur_stada.samningur_virkur,
            COALESCE(cardinality(v_stadur_stada.osamraemi), 0) = 0 as osamraemislaus
           from v_stadur_stada
          where v_stadur_stada.er_i_thjonustu
        ), blandnr as (
         select distinct bunadargreining.company_id
           from bunadargreining
          where bunadargreining.fjarlaegt_at is null and bunadargreining.landnr is not null
        ), bun as (
         select distinct bunadargreining.company_id
           from bunadargreining
          where bunadargreining.fjarlaegt_at is null
        ), tb as (
         select teikning_bord.company_id,
            COALESCE(jsonb_array_length(teikning_bord.haedir), 0) as nh
           from teikning_bord
        ), fg as (
         select distinct lower(regexp_replace(COALESCE(fasteign_greining.heimilisfang, ''::text), '\s+'::text, ' '::text, 'g'::text)) as h
           from fasteign_greining
          where fasteign_greining.lesid_at is not null and COALESCE(fasteign_greining.heimilisfang, ''::text) <> ''::text
        ), hm as (
         select distinct lower(regexp_replace(COALESCE(hus_maelingar.heimilisfang, ''::text), '\s+'::text, ' '::text, 'g'::text)) as h
           from hus_maelingar
          where COALESCE(hus_maelingar.heimilisfang, ''::text) <> ''::text
        ), cd as (
         select customer_documents.fyrirtaeki_id,
            true as any_doc,
            bool_or(customer_documents.link_ok) as link_ok,
            bool_or(customer_documents.reviewed) as reviewed,
            bool_or(customer_documents.doc_type ~~* '%skyrsl%'::text) as skyrsludoc,
            bool_or(customer_documents.doc_type = 'reikningur'::text) as reikningdoc
           from customer_documents
          where customer_documents.fyrirtaeki_id is not null and COALESCE(customer_documents.is_duplicate, false) = false
          group by customer_documents.fyrirtaeki_id
        )
 select b.id,
    b.nafn,
    b.heimilisfang,
    b.netfang,
    b.simi,
    b.has_heimilisfang,
    ((exists ( select 1 from blandnr x where x.company_id = b.id))
      or b.h <> ''::text and (b.h in ( select fg.h from fg))
      or b.h <> ''::text and (b.h in ( select hm.h from hm))) as landnr_tengt,
    ((exists ( select 1 from blandnr x where x.company_id = b.id))
      or b.h <> ''::text and (b.h in ( select fg.h from fg))) as byggingarupplysingar,
    bun.company_id is not null as bunadargreining,
    COALESCE(tb.nh, 0) > 0 as teikningar_haedir,
    COALESCE(st.has_skyrsla, false) as skyrsla,
    COALESCE(st.has_reikningur, false) as reikningur,
    COALESCE(st.has_par, false) as par,
    COALESCE(st.has_srt, false) as srt,
    COALESCE(st.has_taeki, false) as taeki,
    COALESCE(st.i_gatt, false) as gatt,
    COALESCE(st.has_samskipti, false) as samskipti,
    COALESCE(st.samningur_virkur, false) as samningur,
    COALESCE(st.osamraemislaus, false) as osamraemislaus,
    COALESCE(cd.any_doc, false) as skjal_tengt,
    COALESCE(cd.link_ok, false) as skjal_link_ok,
    COALESCE(cd.reviewed, false) as skjal_yfirfarin,
    COALESCE(cd.reikningdoc, false) as reikningdoc,
    COALESCE(cd.skyrsludoc, false) as skyrsludoc,
    COALESCE(cd.skyrsludoc and cd.reikningdoc, false) as badir_skjol
   from base b
     left join st on st.fyrirtaeki_id = b.id
     left join bun on bun.company_id = b.id
     left join tb on tb.company_id = b.id
     left join cd on cd.fyrirtaeki_id = b.id;

comment on view public.v_heilleiki_kunnaskra_radir is
  'Heilleiki kúnnaskrár per fyrirtæki í þjónustu. Talningin v_heilleiki_kunnaskra er SUM af þessu.';

grant select on public.v_heilleiki_kunnaskra_radir to anon, authenticated;

-- Talningin (eitt spjald) les sömu sýn. Dálkar og röð óbreytt frá fyrri útgáfu.
create or replace view public.v_heilleiki_kunnaskra as
 select count(*)::integer as denom,
    count(*) filter (where netfang)::integer as netfang,
    count(*) filter (where simi)::integer as simi,
    count(*) filter (where has_heimilisfang)::integer as heimilisfang,
    count(*) filter (where landnr_tengt)::integer as landnr_tengt,
    count(*) filter (where byggingarupplysingar)::integer as byggingarupplysingar,
    count(*) filter (where bunadargreining)::integer as bunadargreining,
    count(*) filter (where teikningar_haedir)::integer as teikningar_haedir,
    count(*) filter (where skyrsla)::integer as skyrsla,
    count(*) filter (where reikningur)::integer as reikningur,
    count(*) filter (where par)::integer as par,
    count(*) filter (where srt)::integer as srt,
    count(*) filter (where taeki)::integer as taeki,
    count(*) filter (where gatt)::integer as gatt,
    count(*) filter (where samskipti)::integer as samskipti,
    count(*) filter (where samningur)::integer as samningur,
    count(*) filter (where osamraemislaus)::integer as osamraemislaus,
    count(*) filter (where skjal_tengt)::integer as skjal_tengt,
    count(*) filter (where skjal_link_ok)::integer as skjal_link_ok,
    count(*) filter (where skjal_yfirfarin)::integer as skjal_yfirfarin,
    count(*) filter (where reikningdoc)::integer as reikningdoc,
    count(*) filter (where skyrsludoc)::integer as skyrsludoc,
    count(*) filter (where badir_skjol)::integer as badir_skjol
   from v_heilleiki_kunnaskra_radir;
