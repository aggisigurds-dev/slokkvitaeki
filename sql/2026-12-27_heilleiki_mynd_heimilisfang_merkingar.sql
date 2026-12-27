-- 27.12.2026 — BÚIÐ AÐ KEYRA (migrations heilleiki_mynd_heimilisfang_merkingar og heilleiki_husmynd_gatt_ekki_loftmynd).
-- Agnar: heimilisfang = fyrri úttektarskýrsla, mynd af fasteigninni og búnaður merktur á teikningu í yfirlitið
-- (556 „Heilleiki kúnnaskrár") og perukassann á Ársskoðun (589). Báðir staðir lesa sömu sýnirnar.

create table if not exists public.heimilisfang_sannreynt (
  fyrirtaeki_id bigint primary key references public.fyrirtaeki(id) on delete cascade,
  heimilisfang_skrad text, heimilisfang_skyrsla text, kt_skyrsla text, skjal_id bigint, skyrsla_ar integer,
  nidurstada text not null check (nidurstada in ('passar','stadfest','misraemi','engin_skyrsla','olaesilegt')),
  skyring text, af text, yfirfarid_at timestamptz not null default now());
create table if not exists public.husmynd_mat (
  fyrirtaeki_id bigint primary key references public.fyrirtaeki(id) on delete cascade,
  url text not null, mat text not null check (mat in ('gott','ohaeft')),
  skyring text, af text, metid_at timestamptz not null default now());

-- RLS: starfsfólk les, þjónslykillinn skrifar, anon sér ekkert.
alter table public.heimilisfang_sannreynt enable row level security;
alter table public.husmynd_mat enable row level security;
revoke all on public.heimilisfang_sannreynt, public.husmynd_mat from anon;
create policy starfsfolk_les on public.heimilisfang_sannreynt for select to authenticated
  using (coalesce(auth.jwt() ->> 'rola','') in ('Admin','Starfsmaður','Afgreiðsla'));
create policy starfsfolk_les on public.husmynd_mat for select to authenticated
  using (coalesce(auth.jwt() ->> 'rola','') in ('Admin','Starfsmaður','Afgreiðsla'));

-- Þrír dálkar aftast í v_heilleiki_kunnaskra_radir (annað óbreytt frá 2026-12-23_heilleiki_landnr_ur_eign_rodum.sql;
-- lifandi skilgreining: select pg_get_viewdef('v_heilleiki_kunnaskra_radir'::regclass, true)):
--   husmynd             mynd í app_settings.co_bygging_mynd sem er ekki loftmynd úr verkbord-files og ekki metin 'ohaeft' í
--                       husmynd_mat; sé engin þar gildir fyrirtaeki.eign->>'mynd'
--   heimilisfang_passar heimilisfang_sannreynt.nidurstada 'passar'/'stadfest' OG heimilisfangið óbreytt síðan það var borið saman
--   bunadur_merktur     v_bgr_yfirlit (slokkvibunadur/brunakerfi/tillogur/raunstadir > 0) eða merki á teikning_bord sem er ekki 'sign'
-- v_heilleiki_kunnaskra: count(*) filter (where …) fyrir sömu þrjá dálka, aftast.
