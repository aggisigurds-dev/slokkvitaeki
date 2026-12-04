-- v_stadur_kerfi sýnir líka kerfi á ÓFLOKKUÐUM stöðum (03.12.2026)
--
-- Sýnin tengdi stadur_kerfi við v_stadur_flokkun með INNER JOIN. Staður án raðar í stadur_flokkun (nýstofnað félag, eða staður
-- sem sjálfvirka flokkunin hefur ekki náð) missti því allar kerfaraðir sínar úr sýninni: hak í „Aðrar þjónustur" á prófílnum
-- skrifaðist rétt í stadur_kerfi og thjonusta, en hvarf af skjánum við næstu endurhleðslu.
--
-- Mælt fyrir keyrslu: stadur_kerfi 3.808 raðir, sýnin 3.800 — 8 raðir á 4 stöðum faldar, þar af 4 skráðar „okkar".
-- 665 staðir áttu enga flokkunarröð, 44 þeirra í þjónustu. Eftir keyrslu: sýnin 3.808 raðir.
--
-- Breytingin er textaskipti á skilgreiningu sýnarinnar: LEFT JOIN, og nafn/heimilisfang falla á fyrirtaeki þegar flokkun vantar.
-- Flokkunardálkarnir (tegund, notkunarflokkur, skylt …) eru þá NULL. Keyrt sem migration `v_stadur_kerfi_synir_oflokkada_stadi`.

do $$
declare d text; n text;
begin
  d := pg_get_viewdef('public.v_stadur_kerfi'::regclass, true);
  if d ~ 'LEFT JOIN v_stadur_flokkun' then return; end if;   -- þegar keyrt
  n := replace(d, 'JOIN v_stadur_flokkun v USING (fyrirtaeki_id)',
                  'JOIN fyrirtaeki f ON f.id = k.fyrirtaeki_id' || E'\n     LEFT JOIN v_stadur_flokkun v USING (fyrirtaeki_id)');
  if n = d then raise exception 'v_stadur_kerfi: JOIN-setningin fannst ekki — engu breytt'; end if;
  d := n;
  n := replace(d, E'    v.nafn,\n    v.heimilisfang,',
                  E'    COALESCE(v.nafn, f.nafn) AS nafn,\n    COALESCE(v.heimilisfang, f.heimilisfang) AS heimilisfang,');
  if n = d then raise exception 'v_stadur_kerfi: nafn/heimilisfang fundust ekki — engu breytt'; end if;
  execute 'create or replace view public.v_stadur_kerfi as ' || n;
end $$;

-- Sannreyning eftir keyrslu:
--   select (select count(*) from stadur_kerfi) = (select count(*) from v_stadur_kerfi);   -- true
