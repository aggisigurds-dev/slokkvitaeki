-- Dagbók 9 (24.12.2026): „Customer does not accept electronic invoices" er venjulegt svar Payday, ekki villa í appinu.
--   fór í pósti            → ekkert skráð (krafan sjálf er þegar í Dagbókinni)
--   ekkert netfang         → flokkur 'krafa', merkt villa: viðskiptavinurinn fékk engan reikning, aðeins kröfu í banka
--   önnur Payday-villa     → áfram 'villa' eins og aðrar nýjar villur
create or replace function public.dagbok_tr_villur() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v_sub text; v_hver text; v_hofnun boolean; v_vegna text;
begin
  begin
    if coalesce(new.tegund, '') in ('audlind', 'app:localstorage_fullt') then return null; end if;
    v_hofnun := new.tegund = 'app:payday_xml_hafnad' and coalesce(new.skilabod, '') ~* 'does not accept electronic';
    if v_hofnun and new.skilabod !~ 'EKKI sendur í pósti' and new.skilabod ~ 'sendur í pósti' then return null; end if;
    if (select count(*) from dagbok d where d.adgerd = left(coalesce(new.tegund, 'villa'), 60) and d.ts > now() - interval '24 hours') >= 40 then return null; end if;
    begin v_sub := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub';
    exception when others then v_sub := null; end;
    v_hver := nullif(btrim(coalesce(new.notandi, '')), '');
    if coalesce(v_sub, '') not like 'hub:%' then
      perform set_config('app.dagbok_notandi', case when v_hver is null or v_hver like 'netlify:%' then 'Kerfi' else v_hver end, true);
    end if;
    if v_hofnun and new.skilabod ~ 'EKKI sendur í pósti' then
      v_vegna := split_part(new.skilabod, ' — Payday', 1);
      perform dagbok_skra('krafa', left(new.tegund, 60), 'villur', new.id::text, null, null,
        'Viðskiptavinur fékk engan reikning: ' || left(v_vegna, 200) || ' — vantar netfang, aðeins krafa í banka',
        null, null, null, 'kveikja', true);
    else
      perform dagbok_skra('villa', left(coalesce(new.tegund, 'villa'), 60), 'villur', new.id::text, null, null,
        'Villa í appinu (' || replace(coalesce(new.tegund, 'óþekkt'), 'app:', '') || '): ' || left(coalesce(new.skilabod, ''), 300),
        null, null, null, 'kveikja', true);
    end if;
    perform set_config('app.dagbok_notandi', '', true);
  exception when others then
    raise warning 'dagbok_tr_villur: %', sqlerrm;
  end;
  return null;
end $$;

-- Færslurnar sem bakfyllingin bjó til fyrr í dag endurflokkaðar (engu eytt).
update public.dagbok d
   set flokkur = 'krafa',
       villa = (v.skilabod ~ 'EKKI sendur í pósti'),
       lysing = case when v.skilabod ~ 'EKKI sendur í pósti'
                     then 'Viðskiptavinur fékk engan reikning: ' || left(split_part(v.skilabod, ' — Payday', 1), 200) || ' — vantar netfang, aðeins krafa í banka'
                     else left(split_part(v.skilabod, ' — Payday', 1), 200) || ' — tekur ekki við rafrænum reikningi, fór í pósti' end
  from public.villur v
 where d.tafla = 'villur' and d.rod_id = v.id::text and d.flokkur = 'villa'
   and v.tegund = 'app:payday_xml_hafnad' and v.skilabod ~* 'does not accept electronic' and v.skilabod ~ 'sendur í pósti';
