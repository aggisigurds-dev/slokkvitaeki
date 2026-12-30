-- 30.12.2026 (Agnar): „þegar ég set í reikning þá þyrfti ég helst að geta sett inn tölvupóstinn þar inn fyrir kröfuna".
-- Netfang slegið inn á EINN reikning. Tómt = skráð netfang viðskiptavinarins gildir. Lesið af payday-push (buildPayload á undan skráða).
alter table public.solur add column if not exists krafa_netfang text;
comment on column public.solur.krafa_netfang is 'Netfang sem starfsmaður sló inn fyrir ÞENNAN reikning (30.12.2026). Tómt = skráð netfang viðskiptavinarins gildir. Lesið af payday-push.';
-- Skipti salan um kennitölu eftir á má netfang fyrri viðskiptavinar ekki fylgja (nema nýtt sé skráð í sömu vistun).
create or replace function public.solur_krafa_netfang_kt() returns trigger language plpgsql set search_path = public as $$
declare g text := regexp_replace(coalesce(old.customer_kt,''),'\D','','g'); n text := regexp_replace(coalesce(new.customer_kt,''),'\D','','g');
begin
  if g not in ('','9999999999') and g <> n and new.krafa_netfang is not distinct from old.krafa_netfang then
    new.krafa_netfang := null;
  end if;
  return new;
end $$;
drop trigger if exists trg_solur_krafa_netfang_kt on public.solur;
create trigger trg_solur_krafa_netfang_kt before update of customer_kt on public.solur
  for each row when (old.krafa_netfang is not null) execute function public.solur_krafa_netfang_kt();
