-- 28.12.2026 (Agnar: ógerðar stigleiðslu- og úðaskoðanir færast í janúar 2027).
-- v_thjonusta_stada.naesta_skodun reiknaði fyrstu skoðun staðar án skýrslu alltaf á LÍÐANDI ár: janúar varð janúar 2026 („fram yfir tíma") og
-- óhreyfður desember hefði hoppað í desember 2027 á nýársnótt. Ný regla, aðeins fyrir önnur kerfi en slökkvitæki og aðeins þegar hvorki
-- skýrsla né reikningur er til: fyrsti skoðunarmánuður á eða eftir upphafsdegi þjónustunnar (thjonusta.fra). Allar aðrar raðir óbreyttar.
-- Endurkeyranlegt: finnist gamla segðin ekki og sú nýja er komin gerist ekkert.
do $$
declare d text := pg_get_viewdef('public.v_thjonusta_stada'::regclass, true);
        gamalt text := 'make_date(COALESCE(GREATEST(sk.ar, rk.ar), EXTRACT(year FROM CURRENT_DATE)::integer - 1) + GREATEST(1, COALESCE(t.tidni_man, ke.tidni_man) / 12), COALESCE(t.manudur, sk.manudur, rk.manudur)::integer, 1)';
        nytt text;
begin
  nytt := 'CASE WHEN t.kerfi <> ''slokkvitaeki''::text AND GREATEST(sk.ar, rk.ar) IS NULL AND t.fra IS NOT NULL THEN make_date(EXTRACT(year FROM t.fra)::integer + CASE WHEN COALESCE(t.manudur, sk.manudur, rk.manudur)::numeric < EXTRACT(month FROM t.fra) THEN 1 ELSE 0 END, COALESCE(t.manudur, sk.manudur, rk.manudur)::integer, 1) ELSE ' || gamalt || ' END';
  if d like '%EXTRACT(year FROM t.fra)%' then return; end if;
  if (length(d) - length(replace(d, gamalt, ''))) / length(gamalt) <> 1 then raise exception 'segðin fannst ekki nákvæmlega einu sinni'; end if;
  execute 'create or replace view public.v_thjonusta_stada as ' || replace(d, gamalt, nytt);
end $$;
