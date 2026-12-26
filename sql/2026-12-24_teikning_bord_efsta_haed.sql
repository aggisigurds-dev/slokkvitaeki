-- 2026-12-24 · teikning_bord: efstu reitirnir (image_url, markers) fylgja alltaf fyrstu hæð.
--
-- Röðin ber sömu upplýsingar á tveimur stöðum: efst (eldri kóði, ein hæð) og í haedir[0]. Skriftur sem uppfærðu aðeins haedir
-- skildu efsta reitinn eftir; 7 af 294 röðum báru aðra teikningu þar (mælt 24.12.2026) og gátu sýnt rangt hús undir merkjunum.
-- Hæðin ræður: appið (375 adalslod) og TurboPaint lesa hana fyrst. Hér er það tryggt fyrir alla sem skrifa.
-- Afturköllun:  drop trigger trg_teikning_bord_efsta_haed on public.teikning_bord; drop function public.teikning_bord_efsta_haed();
create or replace function public.teikning_bord_efsta_haed() returns trigger
language plpgsql set search_path = '' as $$
declare h jsonb;
begin
  if jsonb_typeof(new.haedir) = 'array' and jsonb_array_length(new.haedir) > 0 then
    h := new.haedir -> 0;
    if coalesce(h ->> 'image_url', '') <> '' then new.image_url := h ->> 'image_url'; end if;
    if jsonb_typeof(h -> 'markers') = 'array' then new.markers := h -> 'markers'; end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_teikning_bord_efsta_haed on public.teikning_bord;
create trigger trg_teikning_bord_efsta_haed before insert or update on public.teikning_bord
  for each row execute function public.teikning_bord_efsta_haed();
