-- 30.12.2026 (Agnar: slökkvikerfi í eldhúsháfum á 6 mánaða fresti): vinnulistinn „Slökkvikerfi" tekur tvær skoðanir á ári.
--  · slokkvikerfi_skodanir.umferd: 1. og 2. skoðun ársins. Einkvæmt á (kerfi_id, ar, umferd) í stað (kerfi_id, ar).
--  · Þegar skoðun er lokið færist slokkvikerfi.skodunarmanudur á „skoðunardagur + tíðni" (thjonusta.tidni_man, annars kerfi.tidni_man).
--  · v_slokkvikerfi_yfirlit sýnir nýjustu umferð ársins. Næsta umferð opnast mánuði fyrir skoðunarmánuðinn, þegar sú fyrri er lokin og rukkuð
--    (órukkuð umferð hverfur því aldrei úr listanum né úr reikningsforminu).
alter table public.slokkvikerfi_skodanir add column if not exists umferd smallint not null default 1 check (umferd between 1 and 12);
alter table public.slokkvikerfi_skodanir drop constraint if exists slokkvikerfi_skodanir_kerfi_id_ar_key;
alter table public.slokkvikerfi_skodanir drop constraint if exists slokkvikerfi_skodanir_kerfi_ar_umferd_key;
alter table public.slokkvikerfi_skodanir add constraint slokkvikerfi_skodanir_kerfi_ar_umferd_key unique (kerfi_id, ar, umferd);

create or replace function public.slokkvikerfi_naesti_manudur() returns trigger language plpgsql set search_path = public as $f$
declare t int;
begin
  if new.status = 'final' and new.dags_skodunar is not null
     and (tg_op = 'INSERT' or old.status is distinct from 'final' or old.dags_skodunar is distinct from new.dags_skodunar) then
    select coalesce((select th.tidni_man from thjonusta th where th.fyrirtaeki_id = new.fyrirtaeki_id and th.kerfi = 'slokkvikerfi_eldhus'),
                    (select ke.tidni_man from kerfi ke where ke.kodi = 'slokkvikerfi_eldhus'), 12) into t;
    update slokkvikerfi set skodunarmanudur = extract(month from new.dags_skodunar + make_interval(months => t))::smallint where id = new.kerfi_id;
  end if;
  return new;
end $f$;
drop trigger if exists slokkvikerfi_naesti_manudur on public.slokkvikerfi_skodanir;
create trigger slokkvikerfi_naesti_manudur after insert or update on public.slokkvikerfi_skodanir
  for each row execute function public.slokkvikerfi_naesti_manudur();

create or replace view public.v_slokkvikerfi_yfirlit with (security_invoker = true) as
 select k.id as kerfi_id, k.fyrirtaeki_id, f.nafn, f.kennitala, f.heimilisfang, f.postnumer, k.heiti, k.tegund, k.skodunarmanudur, k.verd_an_vsk,
    k.nota, k.i_thjonustu, k.ur_thjonustu_at, k.fyrri_adili, k.fyrri_skodun, k.updated_at,
    coalesce(f.er_i_thjonustu, false) as i_arsskodun,
    extract(year from now())::integer as ar_nu,
    s.id as skodun_id, s.status as skodun_status, s.dags_skodunar, s.skodad_at, s.skyrsla_at, s.send_at, s.reikningur_at, s.kostnadur,
    (select max(x.dags_skodunar) from slokkvikerfi_skodanir x where x.kerfi_id = k.id and x.status = 'final') as sidast_okkar,
    (select coalesce(array_agg(distinct x.ar order by x.ar), '{}'::integer[]) from slokkvikerfi_skodanir x where x.kerfi_id = k.id and x.status = 'final') as ar_med_skyrslu,
    (case when n.id is null then 1 when s.id is null then n.umferd + 1 else n.umferd end)::integer as umferd
   from slokkvikerfi k
   join fyrirtaeki f on f.id = k.fyrirtaeki_id
   left join lateral (select x.id, x.umferd,
        (x.status = 'final' and x.reikningur_at is not null and k.skodunarmanudur > extract(month from x.dags_skodunar)
          and extract(month from now()) >= k.skodunarmanudur - 1) as naesta_opin
      from slokkvikerfi_skodanir x where x.kerfi_id = k.id and x.ar = extract(year from now())::integer order by x.umferd desc limit 1) n on true
   left join slokkvikerfi_skodanir s on s.id = n.id and n.naesta_opin is not true;

-- Varmaland: skoðað 22.09.2026 → næst í mars 2027.
update public.slokkvikerfi k set skodunarmanudur = 3 where k.id = 1 and k.skodunarmanudur = 6
  and exists (select 1 from public.slokkvikerfi_skodanir s where s.kerfi_id = 1 and s.status = 'final' and s.dags_skodunar = date '2026-09-22');
