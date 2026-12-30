-- 30.12.2026 (Agnar: „Jaboki breyta þvi i 6manada"): slökkvikerfi í eldhúsháfum eru prófuð á 6 mánaða fresti (HMS 6.048, kafli 8).
-- v_thjonusta_stada.naesta_skodun reiknaði í heilum árum (GREATEST(1, tidni/12)), svo 6 mánuðir gáfu áfram sömu dagsetningu og 12.
-- Ný grein: tíðni undir 12 mánuðum og þekktur skoðunardagur → fyrsti dagur mánaðarins „síðasta skoðun + tíðni". Ekkert annað kerfi er undir 12.
-- Hættir við allt ef önnur röð en slokkvikerfi_eldhus breytist. Endurkeyranlegt.
do $$
declare d text := pg_get_viewdef('public.v_thjonusta_stada'::regclass, true);
        akkeri text := 'WHEN t.kerfi <> ''slokkvitaeki''::text AND GREATEST(sk.ar, rk.ar) IS NULL AND t.fra IS NOT NULL THEN make_date(';
        ny text := 'WHEN t.kerfi <> ''slokkvitaeki''::text AND COALESCE(t.tidni_man, ke.tidni_man) < 12 AND GREATEST(sk.dags, sko.dags) IS NOT NULL THEN (date_trunc(''month'', GREATEST(sk.dags, sko.dags)::timestamp) + make_interval(months => COALESCE(t.tidni_man, ke.tidni_man)::integer))::date ';
        n int;
begin
  create temp table _fyrir on commit drop as select thjonusta_id, to_jsonb(v) r from public.v_thjonusta_stada v;
  update public.kerfi set tidni_man = 6 where kodi = 'slokkvikerfi_eldhus';
  if d not like '%make_interval(months%' then
    if (length(d) - length(replace(d, akkeri, ''))) / length(akkeri) <> 1 then raise exception 'segðin fannst ekki nákvæmlega einu sinni'; end if;
    execute 'create or replace view public.v_thjonusta_stada as ' || replace(d, akkeri, ny || akkeri);
  end if;
  select count(*) into n from _fyrir f full join (select thjonusta_id, kerfi, to_jsonb(v) r from public.v_thjonusta_stada v) e using (thjonusta_id)
   where f.r is distinct from e.r and e.kerfi is distinct from 'slokkvikerfi_eldhus';
  if n > 0 then raise exception '% aðrar raðir breyttust', n; end if;
end $$;
