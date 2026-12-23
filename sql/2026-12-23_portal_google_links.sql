-- Optional Google identity links for EXISTING named portal users only, owner database.
begin;
create table if not exists public.portal_google_links (
  portal_uid text primary key,
  base_id text not null,
  google_sub text not null unique,
  linked_email text not null,
  created_at timestamptz not null default now()
);
alter table public.portal_google_links enable row level security;
revoke all on public.portal_google_links from public, anon, authenticated, service_role;
grant select,insert,delete on public.portal_google_links to service_role;
commit;
