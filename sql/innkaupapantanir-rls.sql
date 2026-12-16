-- innkaupapantanir-rls.sql (16.12.2026, verk 8eeff6ce) — EKKI KEYRT ENN. Keyrsla: Supabase → SQL Editor.
--
-- Taflan innkaupapantanir var stofnuð með „Allow all" (líka anon). Nú þegar pantanir verða til á að loka henni eins og
-- öðrum töflum: aðeins innskráðir starfsmenn (sama regla og á vorur). /api/birgdir notar þjónustulykil og finnur
-- engan mun; öryggisafrit (49-backup) les sem starfsmaður og virkar áfram.
--
-- Afturköllun: create policy "Allow all innkaupapantanir" on public.innkaupapantanir using (true) with check (true);

begin;

alter table public.innkaupapantanir enable row level security;
drop policy if exists "Allow all innkaupapantanir" on public.innkaupapantanir;
drop policy if exists starfsfolk_all on public.innkaupapantanir;
create policy starfsfolk_all on public.innkaupapantanir for all to authenticated
  using (coalesce(auth.jwt() ->> 'rola', '') in ('Admin', 'Starfsmaður', 'Afgreiðsla'))
  with check (coalesce(auth.jwt() ->> 'rola', '') in ('Admin', 'Starfsmaður', 'Afgreiðsla'));
revoke all on table public.innkaupapantanir from anon;
revoke all on sequence public.innkaupapantanir_id_seq from anon;

commit;
