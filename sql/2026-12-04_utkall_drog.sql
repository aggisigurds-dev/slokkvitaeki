-- 2026-12-04 — Vinnudrög útkalla (548 Gera reikning, Binni Firestarter).
--
-- Agnar 04.12.2026: Binni á að geta GEYMT drög, skráð efni, sett inn viðhengi eða tekið mynd af nótu, haft frjálst
-- vinnusvæði (texta), og búið til drög fyrir fyrirtæki sem eru ekki komin í kerfið og tengt síðar — allt úr símanum.
--
-- Af hverju eigin tafla en ekki solur-drög: hvert solur-innskot tekur R-númer (solur_set_num, nextval á reikningur_seq),
-- og solur krefst greiðanda/kt. Vinnudrög fá ekkert R-númer fyrr en „Búa til reikningsdrög" er smellt; þá er solur_id
-- skrifað hingað og drögin læsast (ekki hægt að búa til annan reikning úr sömu drögum).
--
-- nytt: frjáls texti um fyrirtæki sem er ekki til í fyrirtaeki ({nafn, heimilisfang, simi, netfang, kt, tengilidur}).
--   Reikningur verður ekki til fyrr en drögin eru tengd fyrirtaeki_id (548 stofnar aldrei fyrirtæki — 490 á kt-vörnina).
-- vidhengi: [{path, nafn, mime, size, nota, vasinn_id, at, hofundur, eytt_at}] — skrár í geymslunni 'vasinn' undir
--   utkall-drog/<id>/…; nótur (kvittanir) fara líka í vasinn-töfluna svo innkaupabókarinn les þær. Fjarlægt = eytt_at.
-- Ekkert eytt: deleted_at.
-- RLS: aðeins starfsfólk (sama tjáning og fyrirtaeki/customers_base), engin anon-regla.

create table if not exists public.utkall_drog (
  id           bigserial primary key,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  hofundur     text,
  breytt_af    text,
  fyrirtaeki_id bigint references public.fyrirtaeki(id),
  nytt         jsonb,
  teg          text not null default 'utkall' check (teg in ('utkall', 'bud', 'uttekt')),
  kerfi        text not null default 'brunakerfi',
  linur        jsonb not null default '[]'::jsonb,
  an_afsl      boolean not null default false,
  texti        text,
  nota         text,
  vidhengi     jsonb not null default '[]'::jsonb,
  solur_id     bigint references public.solur(id),
  solur_num    text,
  status       text not null default 'opid' check (status in ('opid', 'reikningur', 'lokad')),
  deleted_at   timestamptz
);

create index if not exists utkall_drog_opin_idx on public.utkall_drog (updated_at desc) where deleted_at is null;
create index if not exists utkall_drog_fyrirtaeki_idx on public.utkall_drog (fyrirtaeki_id);

create or replace function public.utkall_drog_touch() returns trigger language plpgsql as $f$
begin
  new.updated_at := clock_timestamp();
  return new;
end $f$;

drop trigger if exists trg_utkall_drog_touch on public.utkall_drog;
create trigger trg_utkall_drog_touch before update on public.utkall_drog
  for each row execute function public.utkall_drog_touch();

alter table public.utkall_drog enable row level security;

drop policy if exists starfsfolk_all on public.utkall_drog;
create policy starfsfolk_all on public.utkall_drog for all to authenticated
  using (coalesce(auth.jwt() ->> 'rola', '') = any (array['Admin', 'Starfsmaður', 'Afgreiðsla']))
  with check (coalesce(auth.jwt() ->> 'rola', '') = any (array['Admin', 'Starfsmaður', 'Afgreiðsla']));

comment on table public.utkall_drog is 'Vinnudrög útkalla/búðarsölu úr 548 Gera reikning (Binni Firestarter). Ekkert R-númer fyrr en solur-drög verða til (solur_id).';

-- Seinni migration sama dag (utkall_drog_reikn_texti): texti = vinnusvæði, reikn_texti = texti á reikning, nota = innri nóta.
alter table public.utkall_drog add column if not exists reikn_texti text;
