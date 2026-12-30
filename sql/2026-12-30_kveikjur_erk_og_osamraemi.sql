-- 30.12.2026: tvær villur úr skrám grunnsins (önnur umferð villuleitar). Keyrt í framleiðslu 30.12.2026.
--
-- 1) thjb_krokur (email_digest): „invalid input syntax for type bigint: "erk:…"" 27× á sólarhring.
--    left join … on channel_ref ~ '^email:\d+$' and e.id = substring(channel_ref from 7)::bigint
--    Postgres lofar EKKI að meta skilyrðin í röð, svo umbreytingin keyrði líka á tilvísunum sem byrja ekki á email:.
--    Fallið gleypir villuna í viðvörun, svo sent svar endurmat aldrei málin sem það átti við. CASE lofar röðinni.
-- 2) stadur_osamraemi_maela (cron 05:55): féll 28.12 á heilsuspjald_lykill_idx þegar fjöldi staða varð aftur sá sami og áður
--    (fjöldinn er í titlinum), og þá vantaði mælingu dagsins í stadur_osamraemi_saga (27.12 → 29.12).
do $$
declare d text; g text; n text;
begin
  d := pg_get_functiondef('public.thjb_krokur()'::regprocedure);
  g := $q$left join email_digest e on t.channel_ref ~ '^email:\d+$' and e.id = substring(t.channel_ref from 7)::bigint$q$;
  n := $q$left join email_digest e on e.id = case when t.channel_ref ~ '^email:\d+$' then substring(t.channel_ref from 7)::bigint end$q$;
  if position(g in d) > 0 then execute replace(d, g, n); end if;

  d := pg_get_functiondef('public.stadur_osamraemi_maela()'::regprocedure);
  g := $q$' · flokkar í stadur_osamraemi_saga', alls, now());$q$;
  n := $q$' · flokkar í stadur_osamraemi_saga', alls, now())
    on conflict (coalesce(uppruni, ''::text), flokkur, coalesce(titill, ''::text))
      do update set at = excluded.at, texti = excluded.texti, n = excluded.n, sidast_at = excluded.sidast_at;$q$;
  if position(g in d) > 0 then execute replace(d, g, n); end if;
end $$;
