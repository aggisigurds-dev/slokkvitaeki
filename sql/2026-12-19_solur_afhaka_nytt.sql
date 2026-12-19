-- NÝTT-merkið afhakast sjálfkrafa þegar reikningur er kláraður (Agnar 19.12.2026, beiðni 77).
--
-- NÝTT-hakið (patch 281) lifir í app_settings.settings -> arsskodun_customers -> <fyrirtaeki_id> -> nytt_manual.
-- Áður hvarf það aðeins þegar félagið fékk skoðun á árinu (isDoneYear í 153) og það var handhakað af ef reikningur
-- var gerður — og raðir með Rekstrarfélags-merki (t.d. Heimaleiga) sýndu NÝTT þótt reikningur væri kominn.
--
-- Hér: kveikja á solur sem afhakar NÝTT þegar sala verður `final` (ný eða drög → final), ekki kredit.
-- Hún gildir fyrir ALLAR leiðir sem búa til reikning (appið, Payday-innflutningur, lotur í SQL), ekki bara viðmótið.
-- Villuheld: bili afhökunin má það ALDREI fella reikninginn — undantekning er gleypt.
-- Notar app_settings_merge (djúp-sameining, atómísk), sama leið og AppSettings.save; false er skrifað, ekki eytt.

create or replace function public.solur_afhaka_nytt() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    if NEW.status = 'final'
       and coalesce(NEW.is_credit, false) = false
       and NEW.credit_of is null
       and NEW.customer_id is not null
       and (TG_OP = 'INSERT' or OLD.status is distinct from 'final') then
      if exists (select 1 from app_settings s
                  where s.id = 1
                    and s.settings -> 'arsskodun_customers' -> (NEW.customer_id::text) ->> 'nytt_manual' = 'true') then
        perform public.app_settings_merge(jsonb_build_object('arsskodun_customers',
                  jsonb_build_object(NEW.customer_id::text, jsonb_build_object('nytt_manual', false))));
      end if;
    end if;
  exception when others then
    null;   -- aldrei fella reikning vegna merkis
  end;
  return null;
end $$;

drop trigger if exists solur_afhaka_nytt on public.solur;
create trigger solur_afhaka_nytt
  after insert or update of status on public.solur
  for each row execute function public.solur_afhaka_nytt();
