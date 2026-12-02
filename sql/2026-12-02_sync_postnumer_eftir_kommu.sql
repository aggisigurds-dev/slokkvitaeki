-- 02.12.2026 (keyrt sem migration sync_postnumer_eftir_kommu_20261202)
-- sync_postnumer tók FYRSTU 3 stafa töluna í heimilisfanginu — „Laugavegur 120, 105 Reykjavík" fékk póstnúmer 120
-- (11 félög: þriggja stafa húsnúmer ≥101 og pósthólfanúmer). Nú: (1) tala strax á eftir kommu, (2) tala sem stendur
-- á undan orði/staðarheiti („Hringbraut 119 107 Reykjavík" → 107), (3) gamla reglan til vara. Prófað í færslu sem var
-- afturkölluð: 120/105 → 105, 119 107 → 107, „110 Hyrjarhöfða 1 (892-9340)" → 110, „Pósthólf 200, 222" → 222.
CREATE OR REPLACE FUNCTION public.sync_postnumer()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p text;
BEGIN
  IF NEW.heimilisfang IS NOT NULL AND NEW.heimilisfang <> '' THEN
    SELECT m[1] INTO p FROM regexp_matches(NEW.heimilisfang, ',\s*([1-9]\d{2})\M', 'g') AS m
      WHERE m[1]::int BETWEEN 101 AND 902 LIMIT 1;
    IF p IS NULL THEN
      SELECT m[1] INTO p FROM regexp_matches(NEW.heimilisfang, '\m([1-9]\d{2})\s+[^\s\d(]', 'g') AS m
        WHERE m[1]::int BETWEEN 101 AND 902 LIMIT 1;
    END IF;
    IF p IS NULL THEN
      SELECT m[1] INTO p FROM regexp_matches(NEW.heimilisfang, '\m([1-9]\d{2})\M', 'g') AS m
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
