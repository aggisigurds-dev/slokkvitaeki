-- Dagbók 14 (30.12.2026): tímamörkin á bak við „Ókláruð“ sjást á síðunni.
--
-- Reglurnar í dagbok_oklarad() lesa mörkin úr app_kv ('dagbok_throskuldar'). app_kv er lokuð vafranum (RLS, engin
-- regla), svo síðan gat ekki sagt HVENÆR atriði telst óklárað. Þetta fall skilar sömu mörkum og reglurnar nota,
-- með sömu sjálfgildum, og aðeins stjórnanda. Það les aðeins.

create or replace function public.dagbok_throskuldar()
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare t jsonb;
begin
  if coalesce(auth.jwt() ->> 'rola', '') <> 'Admin' and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    return null;
  end if;
  select value into t from public.app_kv where key = 'dagbok_throskuldar';
  return jsonb_build_object(
    'verkstaedi', coalesce((t->>'verkstaedi_dagar')::int, 7),
    'tilbod',     coalesce((t->>'tilbod_dagar')::int, 7),
    'i_vinnslu',  coalesce((t->>'i_vinnslu_dagar')::int, 3),
    'reikningur', coalesce((t->>'reikningur_dagar')::int, 7),
    'dagskra',    coalesce((t->>'dagskra_dagar')::int, 0),
    'skyrsla',    coalesce((t->>'skyrsla_dagar')::int, 14));
end $function$;

revoke all on function public.dagbok_throskuldar() from public, anon;
grant execute on function public.dagbok_throskuldar() to authenticated, service_role;
