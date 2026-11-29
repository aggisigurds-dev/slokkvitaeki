-- 2026-11-29 — GRUNN-AFSLÁTTARHÓPUR PER REKSTRARFÉLAG
-- Agnar 29.11.2026: „Samræma allan afslátt. Rekstrarfélög sem grunn afslátturinn … setja í rekstrarfélags profile
-- grunn afsláttinn sem allt fylgir." Skjáskot: Bílabúð Benna sýndi „Fast verð — enginn samningsafsláttur" þótt
-- hópur 3 („Bílabúð Benna og Nesdekk", 15%) væri á — og 8 af 12 eignum vantaði hópinn.
--
-- RÓTIN: afsláttarhópur (discount_tier_id) dreifðist AÐEINS per kennitölu (patch 296). Rekstrarfélag spannar margar
-- kennitölur (Benna 711292-2929, Nesdekk 420296-2079, Vagneignir 520402-2410, Berg/Sixt 711292-2849), svo eignir
-- stofnaðar EFTIR að hópurinn var settur (25.11) — allar 8 stofnaðar 26.–27.11 — erfðu hann ekki. customers_base.rekstrarfelag
-- er textagildi; engin rekstrarfélagstafla var til.
--
-- LAUSN: tafla rekstrarfelag_afslattur (rekstrarfélag → grunn discount_tier) + kveikja sem erfir hópinn á NÝJAR eignir
-- (eða þegar eign er fyrst tengd rekstrarfélagi). Fyllingar-aðeins (snertir aldrei eign sem á þegar hóp) og undanþágu-örugg
-- (má ALDREI blokka innsetningu/uppfærslu á fyrirtaeki). Verðleiðir (129/291/296/494) lesa discount_tier_id beint af
-- fyrirtaeki-röðinni, svo dálkurinn er settur á hverja eign (bakfylling + kveikja). ENGIN „GRANT SELECT TO anon".
--
-- Bakfylling keyrð á gögnin 29.11: 8 eignir Benna-hópsins (null → hópur 3); staðfest 12/12 með hóp 3, 0 utan hóps.

create table if not exists public.rekstrarfelag_afslattur (
  rekstrarfelag    text primary key,
  discount_tier_id bigint references public.discount_tiers(id),
  updated_at       timestamptz not null default now(),
  updated_by       text
);
comment on table public.rekstrarfelag_afslattur is
  'Grunn-afsláttarhópur (discount_tier) per rekstrarfélag — allar eignir félaganna erfa hann sjálfkrafa (kveikja fyrirtaeki_tier_erfa). Settur á Rekstrarfélaga-prófílnum. 29.11.2026.';

alter table public.rekstrarfelag_afslattur enable row level security;
-- Krefst starfs-rola, eins og starfsfolk_all á fyrirtaeki (rýni 29.11.2026) — ekki opið á hvern innskráðan.
drop policy if exists rekf_afsl_auth on public.rekstrarfelag_afslattur;
create policy rekf_afsl_auth on public.rekstrarfelag_afslattur for all to authenticated
  using (COALESCE((auth.jwt() ->> 'rola'::text), ''::text) = ANY (ARRAY['Admin'::text, 'Starfsmaður'::text, 'Afgreiðsla'::text]))
  with check (COALESCE((auth.jwt() ->> 'rola'::text), ''::text) = ANY (ARRAY['Admin'::text, 'Starfsmaður'::text, 'Afgreiðsla'::text]));
grant select, insert, update, delete on public.rekstrarfelag_afslattur to authenticated;
grant all on public.rekstrarfelag_afslattur to service_role;

-- Erfða-kveikja: ný eign (eða fyrsta tenging við customer_base_id) erfir grunn-hóp rekstrarfélagsins.
create or replace function public.fyrirtaeki_tier_erfa() returns trigger language plpgsql as $$
declare v_tier bigint;
begin
  begin
    if new.discount_tier_id is not null or new.customer_base_id is null then return new; end if;          -- fyllingar-aðeins
    if tg_op = 'UPDATE' and old.customer_base_id is not distinct from new.customer_base_id then return new; end if;  -- fyrsta-tenging
    select ra.discount_tier_id into v_tier
      from public.customers_base cb
      join public.rekstrarfelag_afslattur ra on ra.rekstrarfelag = cb.rekstrarfelag
     where cb.id = new.customer_base_id
     limit 1;
    if v_tier is not null then new.discount_tier_id := v_tier; end if;
  exception when others then
    return new;   -- afsláttar-fylling má ALDREI blokka innsetningu/uppfærslu á fyrirtaeki
  end;
  return new;
end $$;

drop trigger if exists trg_fyrirtaeki_tier_erfa on public.fyrirtaeki;
create trigger trg_fyrirtaeki_tier_erfa
  before insert or update of customer_base_id on public.fyrirtaeki
  for each row execute function public.fyrirtaeki_tier_erfa();

-- Grunn-hópur Bílabúðar Benna = hópur 3 (15%).
insert into public.rekstrarfelag_afslattur (rekstrarfelag, discount_tier_id, updated_by)
values ('Bílabúð Benna', 3, 'Claude — samræma afslátt 29.11.2026')
on conflict (rekstrarfelag) do update set discount_tier_id = excluded.discount_tier_id, updated_at = now(), updated_by = excluded.updated_by;

-- Bakfylling (keyrð 29.11 á gögnin — hér til heimilda):
-- update public.fyrirtaeki f set discount_tier_id = 3
--   from public.customers_base cb
--  where f.customer_base_id = cb.id and cb.rekstrarfelag = 'Bílabúð Benna'
--    and f.discount_tier_id is null and f.deleted_at is null;
