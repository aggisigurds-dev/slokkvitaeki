-- 2026-11-29 — Agnar: "Láttu þetta bara virka núna og í framtíðinni."
-- Beitt (apply_migration: rekstrarfelag_tier_erfa_customers_base). Lokar veika blettinum sem eftir stóð:
-- fyrirtaeki_tier_erfa (eldri kveikja) erfir grunn-hóp rekstrarfélagsins á NÝJAR/ENDURTENGDAR fyrirtaeki-raðir,
-- en EKKI þegar rekstrarfélag er sett á customers_base-röð sem á ÞEGAR eignir. Þessi kveikja fyllir þá eignir
-- (og viðskiptavini) raðarinnar sem fylgja grunni. Saman ná þær yfir öll tilvik → afslátturinn fylgir sjálfkrafa.
--
-- FYLLINGAR-AÐEINS: snertir aldrei eign/viðskiptavin sem ber þegar hóp (discount_tier_id not null) né eydda (deleted_at).
-- UNDANÞÁGU-ÖRUGG: exception → return new; má ALDREI blokka skrif á customers_base.
-- Prófað afturkræft (DO-blokk sem kastar → rúllar til baka): fyrirtaeki 219 → 3, live vidskiptavin 46 → 3; engin gögn breyttust.

create or replace function public.customers_base_tier_erfa() returns trigger
language plpgsql as $$
declare v_tier bigint;
begin
  begin
    if new.rekstrarfelag is null then return new; end if;
    if tg_op='UPDATE' and new.rekstrarfelag is not distinct from old.rekstrarfelag then return new; end if;
    select discount_tier_id into v_tier
      from public.rekstrarfelag_afslattur
     where rekstrarfelag = new.rekstrarfelag;
    if v_tier is null then return new; end if;
    update public.fyrirtaeki
       set discount_tier_id = v_tier
     where customer_base_id = new.id and deleted_at is null and discount_tier_id is null;
    update public.vidskiptavinir
       set discount_tier_id = v_tier
     where customer_base_id = new.id and deleted_at is null and discount_tier_id is null;
  exception when others then
    return new;  -- afsláttar-fylling má ALDREI blokka skrif á customers_base
  end;
  return new;
end $$;

drop trigger if exists trg_customers_base_tier_erfa on public.customers_base;
create trigger trg_customers_base_tier_erfa
  after insert or update of rekstrarfelag on public.customers_base
  for each row execute function public.customers_base_tier_erfa();
