-- Dagbók 5 (18.12.2026, migration dagbok_5_fall_er_lota_ekki_null) — LAGFÆRING á dagbok_skra_fall.
-- Villa: er_lota er NOT NULL, en (p_notandi_id = 10) er NULL þegar enginn notandi fylgir (öll Netlify-föllin senda ekkert númer).
-- Insertið kastaði, undantekningin var gleypt (skráning fellir aldrei vistun) og engin póstfærsla úr föllum skráðist — mælt: 0 raðir
-- með heimild 'fall' eftir að postur-senda skráði fyrst. Lagað með coalesce(p_notandi_id = 10, false). Fallið er annars óbreytt;
-- full fallatexti er í migrationinni. Prófað í færslu sem var rúllað til baka: 2 raðir, nafn „Prófun" / „Kerfi", er_lota = false.
create or replace function public.dagbok_skra_fall(p_notandi_id integer, p_notandi_nafn text, p_flokkur text, p_adgerd text, p_tafla text, p_rod_id text, p_fid bigint, p_felag text, p_lysing text, p_upphaed numeric default null, p_villa boolean default false)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare v_nafn text := p_notandi_nafn;
begin
  if not coalesce((select (value->>'virkt')::boolean from public.app_kv where key = 'dagbok_stilling'), true) then return; end if;
  if p_notandi_id is not null then
    select h.nafn into v_nafn from public.hub_adgangar h where h.id = p_notandi_id;
  end if;
  insert into public.dagbok (notandi_id, notandi_nafn, er_lota, flokkur, adgerd, tafla, rod_id, fyrirtaeki_id, felag_nafn, lysing, upphaed, heimild, villa)
  values (p_notandi_id, coalesce(v_nafn, 'Kerfi'), coalesce(p_notandi_id = 10, false), left(coalesce(p_flokkur,'annad'),40), left(coalesce(p_adgerd,'annad'),40),
          p_tafla, p_rod_id, p_fid, p_felag, left(coalesce(p_lysing,''),500), p_upphaed, 'fall', coalesce(p_villa,false));
exception when others then
  raise warning 'dagbok_skra_fall: %', sqlerrm;
end $function$;
