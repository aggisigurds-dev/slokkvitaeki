-- 2026-12-24 — Felldur reikningur og hrein vörusala teljast ekki rukkun á úttekt
--
-- AF HVERJU: „Gleymst að rukka?“ þagði um úttektir sem voru aldrei rukkaðar, því sýnin taldi hvaða reikning sem er:
--   a) reikning sem var kreditfærður að fullu eða felldur í Payday án þess að nýr kæmi í staðinn,
--   b) vörusölu sama ár (t.d. eldvarnateppi eða nýtt tæki) þótt yfirferðin sjálf væri hvergi á reikningi.
--
-- REGLAN (CTE ekki_rukkun):
--   felldur     = kreditnótur sölunnar (ekki void) ná allri upphæðinni, EÐA greiðslumátinn er reikningur og Payday á
--                 aðeins CANCELLED/CREDIT á númerið. Kortasala sem fékk kröfu fyrir mistök stendur því áfram sem greidd.
--   vörusala    = vidskiptategund „bud“ OG engin lína nefnir þjónustu. Merkið eitt dugar ekki: til er „bud“-sala með
--                 yfirferðarlínum. Sala án lína telst rukkun (ólesin er ekki sönnun um neitt).
--   Kreditreikningur (neikvætt skjal) er aldrei rukkun. Stólpa-reglurnar og reglan um fyrri eigendur eru óbreyttar.
--
-- Nýr dálkur AFTAST í v_uttekt_an_reiknings_grunnur og v_gleymt_ad_rukka_uttekt: ekki_rukkun — textinn sem segir á
--   borðinu hvers vegna staðurinn er á listanum þótt númer sjáist á honum.
--
-- Fyrri skilgreiningar eru í audit_vernd (table_name 'view:<nafn>', old_row->>'def'), sama leið og 14.09.2026.
-- Blokkin les lifandi skilgreiningu og hættir ef eitthvert akkeri finnst ekki nákvæmlega einu sinni.

do $breyting$
declare
  g text := pg_get_viewdef('public.v_uttekt_an_reiknings_grunnur'::regclass, true);
  u text := pg_get_viewdef('public.v_gleymt_ad_rukka_uttekt'::regclass, true);
  a1 text := '), reikn_skjal AS MATERIALIZED (';
  a2 text := 'd.fyrirtaeki_id IS NOT NULL' || E'\n' || '        ), sala_ar AS MATERIALIZED (';
  a3 text := 'NOT COALESCE(s.is_credit, false)' || E'\n' || '        ), stadir AS MATERIALIZED (';
  a4 text := 'g.y AS ar' || E'\n' || '   FROM grunnur g';
  b1 text := 'skyrslur_med_skra' || E'\n' || '   FROM v_uttekt_an_reiknings_grunnur';
  a text;
begin
  if position('ekki_rukkun' in g) > 0 then raise exception 'Þegar breytt'; end if;
  foreach a in array array[a1, a2, a3, a4] loop
    if (length(g) - length(replace(g, a, ''))) <> length(a) then raise exception 'Akkeri fannst ekki einu sinni: %', a; end if;
  end loop;
  if (length(u) - length(replace(u, b1, ''))) <> length(b1) then raise exception 'Akkeri í v_gleymt_ad_rukka_uttekt fannst ekki'; end if;

  insert into audit_vernd (table_name, op, row_id, old_row) values
    ('view:v_uttekt_an_reiknings_grunnur', 'UPDATE', '0', jsonb_build_object('def', g)),
    ('view:v_gleymt_ad_rukka_uttekt', 'UPDATE', '0', jsonb_build_object('def', u));

  g := replace(g, a1, $cte$), ekki_rukkun AS MATERIALIZED (
         SELECT s.id, s.num, s.customer_id, EXTRACT(year FROM s.created_at)::integer AS y,
            CASE WHEN COALESCE(k.upph >= (s.samtals - 2), false) OR COALESCE(p.felldur, false) THEN 'felldur' ELSE 'aðeins vörusala' END AS astaeda
           FROM solur s
             LEFT JOIN ( SELECT credit_of, sum(- samtals) AS upph FROM solur
                          WHERE COALESCE(is_credit, false) AND COALESCE(status, '') <> 'void' AND credit_of IS NOT NULL
                          GROUP BY credit_of) k ON k.credit_of = s.id AND s.samtals > 0
             LEFT JOIN ( SELECT reference, true AS felldur FROM payday_invoices_slokk
                          WHERE reference IS NOT NULL
                          GROUP BY reference
                         HAVING bool_or(status = 'CANCELLED') AND NOT bool_or(COALESCE(status, '') NOT IN ('CANCELLED', 'CREDIT'))) p
                    ON p.reference = s.num AND COALESCE(s.greitt_med, 'reikningur') = 'reikningur'
          WHERE NOT COALESCE(s.is_credit, false)
            AND (COALESCE(k.upph >= (s.samtals - 2), false) OR COALESCE(p.felldur, false)
              OR CASE WHEN s.vidskiptategund = 'bud' AND jsonb_typeof(s.linur) = 'array'
                      THEN jsonb_array_length(s.linur) > 0
                       AND s.linur::text !~* 'yfirfer|hleðsl|hledsl|endurhl|áfyll|skýrsluger|skyrsluger|úttekt|uttekt|skoðun|þjónust|eftirlit'
                      ELSE false END)
        ), reikn_skjal AS MATERIALIZED ($cte$);
  g := replace(g, a2, $s$d.fyrirtaeki_id IS NOT NULL AND COALESCE(d.amount, 0) >= 0
            AND NOT (EXISTS ( SELECT 1 FROM ekki_rukkun e WHERE e.num = d.invoice_number))
        ), sala_ar AS MATERIALIZED ($s$);
  g := replace(g, a3, $s$NOT COALESCE(s.is_credit, false)
            AND NOT (EXISTS ( SELECT 1 FROM ekki_rukkun e WHERE e.id = s.id))
        ), stadir AS MATERIALIZED ($s$);
  g := replace(g, a4, $s$g.y AS ar,
    ( SELECT string_agg(e.num || ' ' || e.astaeda, ' · ' ORDER BY e.num) FROM ekki_rukkun e
       WHERE e.customer_id = g.fyrirtaeki_id AND e.y = g.y) AS ekki_rukkun
   FROM grunnur g$s$);
  u := replace(u, b1, $s$skyrslur_med_skra,
    ekki_rukkun
   FROM v_uttekt_an_reiknings_grunnur$s$);

  execute 'create or replace view public.v_uttekt_an_reiknings_grunnur as ' || g;
  execute 'create or replace view public.v_gleymt_ad_rukka_uttekt as ' || u;
end
$breyting$;

-- ── Afturköllun ──────────────────────────────────────────────────────────────────────────
-- Dálkur fer af báðum sýnum, svo háðu sýnirnar (v_gleymt_ad_rukka_uttekt, v_gleymt_uttekt_stolpi, v_uttektarplan) þarf
-- að endurgera með. Vægari leið sem dugar: „create or replace“ með fyrri skilgreiningu úr audit_vernd að viðbættum
-- dálkinum  null::text as ekki_rukkun  aftast í báðum.
