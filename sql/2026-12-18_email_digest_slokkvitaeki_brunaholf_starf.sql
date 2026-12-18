-- 18.12.2026 (Agnar: „Leyfðu öllum að lesa það og fáðu það í lag"). Verk 81f09e2c.
-- Tölvupóstar (patch 448) báðu um hólfið slokkvitaeki@brunaholf.is en email_digest hafði aðeins reglur fyrir
-- eldklar@ og bokhald@eldklar.is, svo vafrinn fékk tómt svar þótt taflan ætti 112 INBOX- og 115 SENT-raðir.
-- Regla að sama mynstri og beidnir_anon_read_eldklar__starf: aðeins innskráður starfsmaður (JWT authenticated + claim rola
-- úr netlify/functions/_sb-jwt.cjs). EKKI anon — hólfið er póstur viðskiptavina og anon-lykillinn er opinber.
-- Prófað í grunni 18.12.2026 (set local role + jwt claims): Admin, Starfsmaður og Afgreiðsla sjá 227 raðir;
-- hlutverk utan starfsmanna og anon sjá 0; hólfið Brunaholf@brunaholf.is er áfram lokað öllum.
create policy beidnir_read_slokkvitaeki_brunaholf__starf on public.email_digest
  for select to authenticated
  using (
    coalesce((auth.jwt() ->> 'rola'), '') = any (array['Admin', 'Starfsmaður', 'Afgreiðsla'])
    and lower(account) = 'slokkvitaeki@brunaholf.is'
  );
-- Afturköllun: drop policy beidnir_read_slokkvitaeki_brunaholf__starf on public.email_digest;
