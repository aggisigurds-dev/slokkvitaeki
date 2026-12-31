-- Aðeins gatt-login á netþjóninum hefur aðgang. Engin Google-tákn geymd.
create table public.portal_google (
  id uuid primary key default gen_random_uuid(),
  notandi_id uuid unique references public.portal_notendur(id) on delete cascade,
  felag_id uuid unique references public.portal_users(id) on delete cascade,
  binding text not null check (length(binding) = 64),
  linked_at timestamptz not null default now(),
  constraint portal_google_one_owner check (num_nonnulls(notandi_id, felag_id) = 1)
);
alter table public.portal_google enable row level security;
revoke all on table public.portal_google from public, anon, authenticated;
grant select, insert, update, delete on table public.portal_google to service_role;
