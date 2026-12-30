-- 2026-08-07 — cascade company renames into uttaeki/lanstaeki (applied live to
-- Supabase osfdzskyvisifcwyjkuk via the Supabase MCP tool; this file is the
-- companion record so the change has repo history, same convention as
-- 2026-06-05_taeki_custody.sql). Re-runnable (create-or-replace + drop-if-exists).
--
-- Agnar (Strandasel 9-11, 2026-08-07): „the tæki disappeared the moment I made
-- the invoice" — he had just renamed the company. uttaeki/lanstaeki link
-- equipment to a company by the `client` NAME STRING (no stable company id
-- used by the app's own UI loaders — patch 158's fyrirtækjaprófíll filters
-- `u.client === co.nafn`, even though uttaeki ALSO carries customer_base_id/
-- worksite_id columns that go unused for this lookup). Renaming a company
-- therefore orphaned its equipment — the profile shows "Engin tæki skráð" (0)
-- though nothing was deleted and customer_base_id is untouched. Several app
-- editors already cascade a rename into uttaeki.client by hand (00-legacy.js,
-- 14-companies-openedit.js, 157-allir-vidskiptavinir.js:922) but not every
-- editor does, so a rename through the wrong one still orphaned the gear.
-- This trigger guarantees the cascade at the DATABASE level for EVERY rename
-- path (any editor, or raw SQL) — see .claude/agents/kunnaskra.md for the
-- full writeup + the query that finds pre-trigger orphaned groups.
-- ---------------------------------------------------------------------------

create or replace function cascade_company_rename_to_equipment()
returns trigger language plpgsql as $$
begin
  if new.nafn is distinct from old.nafn
     and old.nafn is not null and btrim(old.nafn) <> ''
     and new.nafn is not null and btrim(new.nafn) <> '' then
    update uttaeki  set client = new.nafn where client = old.nafn;
    update lanstaeki set client = new.nafn where client = old.nafn;
  end if;
  return new;
end $$;

comment on function cascade_company_rename_to_equipment() is
  'On a company rename (fyrirtaeki/vidskiptavinir.nafn change), move its equipment (uttaeki.client, lanstaeki.client) to the new name so the profile keeps showing the units. Added 2026-08-07 after renames orphaned equipment.';

drop trigger if exists trg_cascade_rename_fyrirtaeki on fyrirtaeki;
create trigger trg_cascade_rename_fyrirtaeki
  after update of nafn on fyrirtaeki
  for each row execute function cascade_company_rename_to_equipment();

drop trigger if exists trg_cascade_rename_vidskiptavinir on vidskiptavinir;
create trigger trg_cascade_rename_vidskiptavinir
  after update of nafn on vidskiptavinir
  for each row execute function cascade_company_rename_to_equipment();
