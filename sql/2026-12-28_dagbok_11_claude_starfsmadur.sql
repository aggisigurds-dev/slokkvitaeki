-- Dagbók 11: Claude birtist sem einn starfsmaður („Claude“), og sami maður ber eitt nafn.
-- Keyrt sem migrations dagbok_claude_starfsmadur og dagbok_eitt_nafn_a_mann.
create or replace function public.dagbok_tr_claude_nafn()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  if coalesce(new.er_lota, false) or coalesce(new.notandi_id = 10, false) or coalesce(new.notandi_nafn ~ '^Lota( \(|$)', false) then
    new.notandi_nafn := 'Claude';
    new.er_lota := true;
  elsif new.notandi_nafn = 'Agnar' then
    new.notandi_nafn := 'Agnar Sigurðsson';
  elsif new.notandi_nafn = 'Hákon' then
    new.notandi_nafn := 'Hákon Baldvinsson';
  end if;
  return new;
end $$;

drop trigger if exists dagbok_claude_nafn on public.dagbok;
create trigger dagbok_claude_nafn before insert on public.dagbok
  for each row execute function public.dagbok_tr_claude_nafn();

update public.dagbok set notandi_nafn = 'Claude', er_lota = true
 where er_lota or notandi_id = 10 or notandi_nafn ~ '^Lota( \(|$)';
update public.dagbok set notandi_nafn = 'Agnar Sigurðsson' where notandi_nafn = 'Agnar';
update public.dagbok set notandi_nafn = 'Hákon Baldvinsson' where notandi_nafn = 'Hákon';
