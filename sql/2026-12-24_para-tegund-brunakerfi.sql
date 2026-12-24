-- 24.12.2026 — pörun skýrslu og reiknings blandar ekki þjónustutegundum (verk 43dd0873 á Verkefnalistanum).
--
-- 1) vidskiptategund_ur_linum: reikningur með „Ársskoðun brunakerfis/brunaviðvörunarkerfis" (vara 315) er brunakerfi. Áður fékk hann
--    „uttekt" ef skýrslugerð og akstur voru líka á honum. Mælt á öllum sölum: breytir aðeins R-001088, R-001678 og R-001679, sem allar bera
--    tegundina brunakerfi nú þegar.
-- 2) auto_pair_customer_document, biðstöðugreinin: skýrsla og óviss reikningur gátu fyllt par af ANNARRI tegund. Nú fer brunakerfisskýrsla
--    aðeins í brunakerfispar, úttektarskýrsla aðeins í úttektarpar og reikningur með óvissa tegund aðeins í úttektarpar.
--    Mælt á 795 sögulegum pörum: 794 hefðu farið eins, eitt (192) hefði beðið.
-- Engar raðir breytast; aðeins skjöl sem verða til hér eftir. Stöðvast ef föllin eru ekki eins og þau voru mæld.
do $m$
declare
  a text; b text;
  a1 constant text := $q$  if coalesce(v_skyrsla,false) and coalesce(v_akstur,false) then return 'uttekt'; end if;$q$;
  b1 constant text := $q$       and (new.doc_type <> 'reikningur'
            or v_teg not in ('uttekt','brunakerfi')
            or p.service_type = v_teg)$q$;
begin
  a := replace(pg_get_functiondef('public.vidskiptategund_ur_linum(jsonb)'::regprocedure), E'\r', '');
  b := replace(pg_get_functiondef('public.auto_pair_customer_document()'::regprocedure), E'\r', '');
  if (length(a) - length(replace(a, a1, ''))) <> length(a1) then raise exception 'vidskiptategund_ur_linum er ekki eins og mælt var'; end if;
  if (length(b) - length(replace(b, b1, ''))) <> length(b1) then raise exception 'auto_pair_customer_document er ekki eins og mælt var'; end if;
  execute replace(a, a1, $q$  -- 24.12.2026: ársskoðun brunakerfis er brunakerfi þótt skýrslugerð og akstur séu á sama reikningi
  if exists (select 1 from jsonb_array_elements(p_linur) l
               left join vorur v on (l->>'product_id') ~ '^\d+$' and v.id = (l->>'product_id')::int
              where v.dk_vorunr = '315' or l->>'desc' ~* '[áa]rssko[ðd]un.{0,12}bruna(kerf|vi[ðd]v)') then
    return 'brunakerfi';
  end if;
$q$ || a1);
  execute replace(b, b1, $q$       -- 24.12.2026: gildir líka um skýrslur og óvissa reikninga (þeir fara aðeins í úttektarpar)
       and case when new.doc_type = 'reikningur'
                then p.service_type = v_teg or (v_teg not in ('uttekt','brunakerfi') and p.service_type = 'uttekt')
                else p.service_type = case when new.doc_type = 'brunakerfi' then 'brunakerfi' else 'uttekt' end end$q$);
end $m$;
