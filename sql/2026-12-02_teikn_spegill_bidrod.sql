-- teikn_spegill_bidrod — biðröð teikningablaða sem þarf að spegla af íslenskri vél (02.12.2026).
--
-- teikningar.hafnarfjordur.is svarar ekki erlendum netþjónum (Netlify/Vercel), sjá netlify/functions/_teikn-spegill.cjs.
-- Þegar teikn-pdf / teikn-blad finna blað sem er ekki komið í spegilinn skrá þau slóðina hér; vaktin á Skrifstofutölvunni
-- (tools/teikn-spegill-vakt.cjs, Task Scheduler „Slokkvitaeki TeiknSpegill", á mínútu fresti) sækir hana beint frá safninu
-- og hleður í turbopaint/teikn-spegill/. Skoðarinn (451) reynir sjálfkrafa aftur á meðan.
-- Aðeins service_role les og skrifar (RLS á, engin stefna).

create table if not exists public.teikn_spegill_bidrod (
  slod       text primary key,
  hysill     text,
  bedid_at   timestamptz not null default now(),
  lokid_at   timestamptz,
  tilraunir  int not null default 0,
  villa      text,
  baeti      int
);

alter table public.teikn_spegill_bidrod enable row level security;

create index if not exists teikn_spegill_bidrod_opin
  on public.teikn_spegill_bidrod (bedid_at desc)
  where lokid_at is null;

comment on table public.teikn_spegill_bidrod is
  'Teikningablöð sem bíða speglunar af íslenskri vél (söfn sem loka á erlenda netþjóna). Skrifað af teikn-pdf/teikn-blad, tæmt af tools/teikn-spegill-vakt.cjs.';
