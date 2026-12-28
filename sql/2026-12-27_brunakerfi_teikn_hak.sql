-- Hök á punkta í „Skynjarar á teikningu“ (593). KEYRT 27.12.2026 (migration brunakerfi_teikn_hak).
create table if not exists public.brunakerfi_teikn_hak (
  fyrirtaeki_id bigint not null, ar integer not null, lykill text not null, haed text not null, teg text not null,
  skodad boolean not null default true, hver text, skodad_kl timestamptz not null default now(), primary key (fyrirtaeki_id, ar, lykill)
);
alter table public.brunakerfi_teikn_hak enable row level security;
revoke all on public.brunakerfi_teikn_hak from anon, authenticated;
grant select, insert, update on public.brunakerfi_teikn_hak to authenticated;
-- reglurnar starfsfolk_les / starfsfolk_nytt / starfsfolk_breytir: rola í ('Admin','Starfsmaður','Afgreiðsla')
