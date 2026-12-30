-- v_stadur_stada.reikningur_taeki: staður með fleiri en einn reikning á skýrsluárinu (28.12.2026)
-- Sýnin las aðeins NÝJASTA reikninginn. Sé úttekt rukkuð á tveimur reikningum sama árs
-- (t.d. tækin í september, skynjararnir í desember) sýndi hún rangt ósamræmi við skýrsluna.
-- Regla: nýjasti reikningur er frá skýrsluárinu, tala hans er önnur en skýrslunnar, og SAMTALA
-- gildra reikninga ársins er NÁKVÆMLEGA tala skýrslunnar → samtalan gildir. Annars óbreytt.
-- Kreditfærðir reikningar (stolpi_reikningar.stada, solur.credit_of) telja ekki.
-- Mælt við breytingu: 3 staðir breyttust af 650, enginn annar dálkur.
do $$ declare d text; a text := '    ri.total_devices AS reikningur_taeki,'; begin
  d := pg_get_viewdef('v_stadur_stada'::regclass);
  if position(a in d) = 0 then raise notice 'þegar keyrt'; return; end if;
  execute 'create or replace view v_stadur_stada with (security_invoker=false) as ' || replace(d, a, $x$
    CASE WHEN ri.total_devices IS DISTINCT FROM rf.total_devices AND ri.invoice_year = rf.report_year AND rf.total_devices > 0
         AND (SELECT sum(z.t) FROM (SELECT DISTINCT ON (regexp_replace(u.invoice_number, '\D', '', 'g')) u.total_devices AS t
                FROM uttekt_reikningur_facts u
               WHERE u.fyrirtaeki_id = f.id AND u.invoice_year = rf.report_year
                 AND NOT EXISTS (SELECT 1 FROM stolpi_reikningar s WHERE s.reikn_nr = regexp_replace(u.invoice_number, '\D', '', 'g') AND s.stada IN ('kreditfaert','kreditreikningur'))
                 AND NOT EXISTS (SELECT 1 FROM solur k JOIN solur o ON o.id = k.credit_of WHERE o.num = u.invoice_number)) z) = rf.total_devices
         THEN rf.total_devices ELSE ri.total_devices END AS reikningur_taeki,$x$);
end $$;
