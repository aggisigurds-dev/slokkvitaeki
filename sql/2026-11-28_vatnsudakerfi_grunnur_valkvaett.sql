-- Úðaslökkvikerfi (vatnsudakerfi) — viðbót d) (28.11.2026). Keyrð EFTIR sql/2026-11-28_vatnsudakerfi_grunnur.sql
-- með samþykki stjórnlotu 28.11.2026 („d) má fylgja").
--
-- d) auto_pair_customer_document: brunakerfispar ('brunakerfi' service_type) sem vísar á reikning sem FÆR tegundina
--    'vatnsudakerfi' síðar er losað (status → vantar_reikning), eins og gert er fyrir 'bud' og 'uttekt'. Úðaslökkvikerfi
--    er ekki brunakerfi (Agnar 28.11.2026), svo brunakerfisskoðun á ekki að teljast rukkuð með úðakerfisreikningi.
--    Áhrif í dag: engin — enginn brunakerfisreikningur í pari er af tegundinni (mælt 28.11.2026, 0 raðir).

do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.auto_pair_customer_document'::regproc);
  n := replace(d,
    $a$(p.service_type = 'brunakerfi' and v_teg in ('bud','uttekt'))$a$,
    $a$(p.service_type = 'brunakerfi' and v_teg in ('bud','uttekt','vatnsudakerfi'))$a$);
  if n = d then raise exception 'auto_pair: brunakerfispar-losunin fannst ekki — engu breytt'; end if;
  execute n;
end $$;

-- ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- e) TILLAGA — EKKI KEYRÐ (stjórnlota 28.11.2026: aðeins ef jafnræði er milli tegunda; það er ekki, sjá neðar).
--
-- set_vidskiptategund (gikkur á solur, BEFORE INSERT OR UPDATE OF greitt_med, source, linur, is_credit) endurreiknar
-- tegundina við hverja slíka breytingu nema tegundin sjálf breytist í sömu færslu. Hún þekkir aðeins source
-- 'uttekt'/'brunakerfi'/'slokkvikerfi' og greitt_med kort/reiðufé → bud; annars vidskiptategund_ur_linum(linur).
-- Handvirk tegund á pos-sölu (brunakerfi, slokkvikerfi EÐA vatnsudakerfi) tapast því öll jafnt við línubreytingu —
-- sérregla fyrir vatnsudakerfi eitt væri ósamhverf. Reglan „handvirk tegund stendur" fyrir allar sölur er ákvörðun Agnars.
--
-- Mælt 28.11.2026 (sjá nótu lotunnar): final-sölur með handvirka tegund (source ≠ tegund): brunakerfi/pos 1, vatnsudakerfi/pos 1
-- (R-001236, vidskiptategund_ur_linum → 'ovisst'). audit_vernd: engin þeirra hefur TAPAÐ tegundinni enn.
--
-- Tillagan, ef Agnar segir já (jafnræði — allar handvirkar tegundir standa):
--   if tg_op = 'UPDATE' and old.vidskiptategund is not null
--      and old.vidskiptategund is distinct from (case when lower(coalesce(old.greitt_med,'')) in ('kort','reidufe','pening','reiðufé') then 'bud'
--                                                   when old.source in ('slokkvikerfi','brunakerfi','uttekt') then old.source
--                                                   else vidskiptategund_ur_linum(old.linur) end) then
--     return new;   -- tegundin var sett handvirkt (ekki afleidd) → stendur þar til henni er breytt beint
--   end if;
