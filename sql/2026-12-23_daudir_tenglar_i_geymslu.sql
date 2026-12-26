-- Keyrt 23.12.2026 (Supabase-migration daudir_tenglar_i_geymslu_20261223). Agnar: dauðir tenglar af frumritum eru oft gervifrumrit,
-- betra að henda þeim út svo sjáist hvað vantar. 181 lína án skráar fór HEIL í geymslutöflu og hvarf úr customer_documents.
--   sækja aftur:  insert into customer_documents (<dálkar>) select <dálkar> from customer_documents_daudir where id = <id>;
-- Regla: lína með link_ok = false, enga drive_file_id og ekkert storage_path er ekki skjal. Lína með lifandi storage_path er EKKI dauð.
create table if not exists public.customer_documents_daudir (like public.customer_documents including defaults);
alter table public.customer_documents_daudir
  add column if not exists tekid_ut_at timestamptz default now(),
  add column if not exists tekid_ut_af text,
  add column if not exists astaeda text;
alter table public.customer_documents_daudir enable row level security;
revoke all on public.customer_documents_daudir from anon, authenticated;
