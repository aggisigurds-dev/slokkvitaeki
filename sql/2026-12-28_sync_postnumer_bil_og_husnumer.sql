-- 28.12.2026 — SPEGILL af fallinu eins og það stendur í grunninum (sótt með pg_get_functiondef 28.12.2026). Þegar keyrt.
-- Kemur í stað sql/2026-12-02_sync_postnumer_eftir_kommu.sql: „bil 105" og húsnúmer („Gata 121") lásust sem póstnúmer.
CREATE OR REPLACE FUNCTION public.sync_postnumer()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p text; s text;
BEGIN
  IF NEW.heimilisfang IS NOT NULL AND NEW.heimilisfang <> '' THEN
    -- 28.12.2026: tala á eftir einingarorði („bil 105", „íbúð 203") er ekki póstnúmer
    s := regexp_replace(NEW.heimilisfang, '\m(bil|íbúð|herbergi|herb\.?|eining|rými)\s*\d+[a-z]?', ' ', 'gi');
    SELECT m[1] INTO p FROM regexp_matches(s, ',\s*([1-9]\d{2})\M', 'g') AS m
      WHERE m[1]::int BETWEEN 101 AND 902 LIMIT 1;
    IF p IS NULL THEN
      SELECT m[1] INTO p FROM regexp_matches(s, '\m([1-9]\d{2})\s+[^\s\d(]', 'g') AS m
        WHERE m[1]::int BETWEEN 101 AND 902 LIMIT 1;
    END IF;
    IF p IS NULL THEN
      -- 28.12.2026: til vara AÐEINS aftast á eftir húsnúmeri eða hæð („Gata 25 108"), aldrei húsnúmerið sjálft („Gata 121")
      SELECT m[1] INTO p FROM regexp_matches(s, '(?:\d[a-zA-Z]?|hæð)\s+([1-9]\d{2})\s*$') AS m
        WHERE m[1]::int BETWEEN 101 AND 902 LIMIT 1;
    END IF;
    IF p IS NOT NULL AND (NEW.postnumer IS NULL OR NEW.postnumer = '' OR NEW.postnumer <> p) THEN
      NEW.postnumer := p;
    END IF;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;   -- ALLTAF LEYFA VISTUN
END $function$;
