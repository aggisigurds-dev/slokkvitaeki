-- Dagbók 10: færslur á nafni lotunnar („Lota (…)“ eða uid 10) eru alltaf merktar er_lota,
-- líka þegar nafnið kemur án auðkennis (app.dagbok_notandi / dagbok_hver_bid).
do $$
declare v_def text; v_new text;
begin
  select pg_get_functiondef(oid) into v_def from pg_proc where proname = 'dagbok_skra' and pronamespace = 'public'::regnamespace;
  v_new := replace(v_def,
    'insert into public.dagbok (',
    'v_lota := v_lota or coalesce(v_id = 10, false) or coalesce(v_nafn like ''Lota (%'', false);' || chr(10) || '  insert into public.dagbok (');
  if v_new = v_def then raise exception 'fann ekki insert-línuna í dagbok_skra'; end if;
  execute v_new;
end $$;

update public.dagbok set er_lota = true where notandi_nafn like 'Lota (%' and not er_lota;
