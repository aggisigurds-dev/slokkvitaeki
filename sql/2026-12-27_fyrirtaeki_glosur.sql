-- 27.12.2026 — Glósur á fyrirtækjaprófílnum (594). Agnar: „geturðu bætt við auka flipa á alla company profiles, sem heitir Glósur …
-- eitt svoldið öflugt glósuskjal … attacha myndir“ og „svissað á milli excel view og word view eða hafa það sitthvort skjalið“.
--
-- 1. fyrirtaeki_glosur: ein röð á skjal (tegund 'skjal' = ritill, 'tafla' = reiknitafla). utgafa hækkar í kveikju við hverja uppfærslu;
--    vafrinn uppfærir með skilyrðinu utgafa = sú sem hann las, svo tveir símar skrifi aldrei hvor yfir annan.
-- 2. LOKUÐ fata `glosur`: frummyndin í fullri stærð og smámynd. Aðeins innskráð starfsfólk.
-- Engin DELETE-heimild: skjal er falið með eytt_at og má endurheimta (update fyrirtaeki_glosur set eytt_at = null where id = …).
--
-- AFTURKÖLLUN: taka 594 úr index.html. Taflan og fatan mega standa.
create table if not exists public.fyrirtaeki_glosur (
  id uuid primary key default gen_random_uuid(),
  fyrirtaeki_id bigint not null references public.fyrirtaeki(id) on delete cascade,
  tegund text not null default 'skjal' check (tegund in ('skjal','tafla')),
  titill text not null default '' check (length(titill) <= 200),
  html text check (length(html) <= 2000000),
  tafla jsonb check (tafla is null or jsonb_typeof(tafla) = 'object'),
  grunnur text not null default 'autt' check (grunnur in ('autt','linur','rudur')),
  ogert int not null default 0,
  utgafa int not null default 1,
  hofundur text,
  breytt_af text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  eytt_at timestamptz
);
create index if not exists fyrirtaeki_glosur_fid on public.fyrirtaeki_glosur (fyrirtaeki_id) where eytt_at is null;
create or replace function public.fyrirtaeki_glosur_utgafa() returns trigger language plpgsql set search_path = '' as $f$
begin
  new.utgafa := old.utgafa + 1; new.updated_at := now();
  new.fyrirtaeki_id := old.fyrirtaeki_id; new.created_at := old.created_at; new.hofundur := old.hofundur;
  return new;
end $f$;
drop trigger if exists trg_fyrirtaeki_glosur_utgafa on public.fyrirtaeki_glosur;
create trigger trg_fyrirtaeki_glosur_utgafa before update on public.fyrirtaeki_glosur for each row execute function public.fyrirtaeki_glosur_utgafa();

alter table public.fyrirtaeki_glosur enable row level security;
revoke all on public.fyrirtaeki_glosur from anon, authenticated;
grant select, insert, update on public.fyrirtaeki_glosur to authenticated;
create policy starfsfolk_les on public.fyrirtaeki_glosur for select to authenticated
  using (coalesce(auth.jwt() ->> 'rola', '') = any (array['Admin','Starfsmaður','Afgreiðsla']));
create policy starfsfolk_inn on public.fyrirtaeki_glosur for insert to authenticated
  with check (coalesce(auth.jwt() ->> 'rola', '') = any (array['Admin','Starfsmaður','Afgreiðsla']));
create policy starfsfolk_breyta on public.fyrirtaeki_glosur for update to authenticated
  using (coalesce(auth.jwt() ->> 'rola', '') = any (array['Admin','Starfsmaður','Afgreiðsla']))
  with check (coalesce(auth.jwt() ->> 'rola', '') = any (array['Admin','Starfsmaður','Afgreiðsla']));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('glosur', 'glosur', false, 41943040, array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif']) on conflict (id) do nothing;
create policy glosur_starfsfolk_les on storage.objects for select to authenticated
  using (bucket_id = 'glosur' and coalesce(auth.jwt() ->> 'rola', '') = any (array['Admin','Starfsmaður','Afgreiðsla']));
create policy glosur_starfsfolk_inn on storage.objects for insert to authenticated
  with check (bucket_id = 'glosur' and coalesce(auth.jwt() ->> 'rola', '') = any (array['Admin','Starfsmaður','Afgreiðsla']));
