-- 2026-12-09 · Annar staður á kennitölu fékk nr. 1 þegar fyrri staðurinn var númerslaus (mx+1 = 0+1).
-- Sama regla og naestaNr í js/patches/490: greatest(hæsta nr, fjöldi staða) + 1.
-- Afturköllun: setja `NEW.stadur_nr := mx + 1;` aftur í stað greatest(mx, fjoldi) + 1.
-- Prófað í afturkallaðri færslu: nýr staður á kt Karl Mikla fékk nr. 3, customer_base_id 1180, brunakerfi 12/handvirkt,
-- og heimilisfang customers_base hélst óbreytt.
CREATE OR REPLACE FUNCTION public.fyrirtaeki_stadur_nr_sjalfvirkt()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE kd text; mx int; fjoldi int;
BEGIN
  IF NEW.stadur_nr IS NOT NULL THEN RETURN NEW; END IF;
  kd := regexp_replace(coalesce(NEW.kennitala, ''), '\D', '', 'g');
  IF length(kd) <> 10 THEN RETURN NEW; END IF;
  SELECT count(*), coalesce(max(f.stadur_nr), 0) INTO fjoldi, mx
  FROM public.fyrirtaeki f
  WHERE regexp_replace(coalesce(f.kennitala, ''), '\D', '', 'g') = kd;
  IF fjoldi > 0 THEN NEW.stadur_nr := greatest(mx, fjoldi) + 1; END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END $function$;
