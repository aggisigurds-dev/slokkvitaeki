-- 23.12.2026 · Agnar: „Fyrirtæki skoðuð með hvorki með skýrslu né reikning. Á ekki að vera með skoðun."
--
-- REGLAN: staður telst skoðaður á árinu AÐEINS ef til er úttektarskýrsla eða gildur úttektarreikningur á STAÐNUM.
-- Dagsetning á tæki (uttaeki.last_insp), hak í appi og heimsókn bílstjóra eru vinnumerki, ekki skoðun.
--
-- Hvað var rangt (mælt sama dag):
--   · v_stadur_stada las arsskodun_report_facts.report_year án þess að athuga hvort skýrslan sé enn skjal staðarins
--     (11 raðir vísuðu á skýrslu sem er ekki til eða á öðru félagi; einn staður taldist skoðaður eingöngu af því).
--   · Búðarsala (vidskiptategund 'bud') og kreditfærðir reikningar töldust „reikningur án skýrslu".
--   · v_thjonusta_stada.sidasta_skodun tók hæsta last_insp tækjanna — þær dagsetningar eru oft skráningardagar.
--   · v_veidin_amber („Skoðuð en engin skýrsla") taldi heimsókn bílstjóra eina og sér sem skoðun.
--   · app_settings.arsskodun_customers[id].last_year_inspected er handvirkt/hakað og gat staðið án skjals.
--
-- Keyrt sem migration 'skodun_adeins_med_skyrslu_eda_reikningi'. Fyrri skilgreiningar: backup_20261223_syn_def.
-- Skiptin eru gerð á lifandi skilgreiningu og FALLA ef textinn sem á að skipta út finnst ekki (keyrist því aðeins einu sinni).

do $mig$
declare d text; e text;
begin
  ------------------------------------------------------------------ v_stadur_stada
  d := pg_get_viewdef('public.v_stadur_stada'::regclass);

  -- skýrsluárið gildir aðeins ef skýrslan er skjal þessa staðar
  e := replace(d, 'arsskodun_report_facts.source_doc_id,
            ( SELECT COALESCE(sum', 'arsskodun_report_facts.source_doc_id,
            CASE WHEN arsskodun_report_facts.source_doc_id IS NULL OR EXISTS (SELECT 1 FROM customer_documents cd WHERE cd.id = arsskodun_report_facts.source_doc_id AND cd.fyrirtaeki_id = arsskodun_report_facts.fyrirtaeki_id)
                 THEN arsskodun_report_facts.report_year END AS ar_gilt,
            ( SELECT COALESCE(sum');
  if e = d then raise exception 'v_stadur_stada: rf fannst ekki'; end if; d := e;
  e := replace(d, 'dsk.ar, rf.report_year', 'dsk.ar, rf.ar_gilt');
  if e = d then raise exception 'v_stadur_stada: rf.report_year fannst ekki'; end if; d := e;

  -- kreditfærðir reikningar telja ekki
  e := replace(d, 'WHERE (uttekt_reikningur_facts.fyrirtaeki_id IS NOT NULL)
          GROUP BY uttekt_reikningur_facts.fyrirtaeki_id', 'WHERE (uttekt_reikningur_facts.fyrirtaeki_id IS NOT NULL)
            AND NOT EXISTS (SELECT 1 FROM stolpi_reikningar s WHERE s.reikn_nr = regexp_replace(uttekt_reikningur_facts.invoice_number, ''\D''::text, ''''::text, ''g''::text) AND s.stada = ANY (ARRAY[''kreditfaert''::text, ''kreditreikningur''::text]))
            AND NOT EXISTS (SELECT 1 FROM solur k JOIN solur o ON o.id = k.credit_of WHERE o.num = uttekt_reikningur_facts.invoice_number)
          GROUP BY uttekt_reikningur_facts.fyrirtaeki_id');
  if e = d then raise exception 'v_stadur_stada: riy fannst ekki'; end if; d := e;
  e := replace(d, 'FROM solur
          WHERE (', 'FROM solur
          WHERE (NOT COALESCE(solur.is_credit, false)) AND (NOT EXISTS (SELECT 1 FROM solur k WHERE k.credit_of = solur.id)) AND (');
  if e = d then raise exception 'v_stadur_stada: sl fannst ekki'; end if; d := e;

  -- búðarsala er ekki skoðun
  e := replace(d, 'max(customer_documents.year) AS ar
           FROM customer_documents
          WHERE ((customer_documents.doc_type = ''reikningur''::text)', 'max(customer_documents.year) AS ar,
            max(customer_documents.year) FILTER (WHERE COALESCE(customer_documents.vidskiptategund, ''''::text) <> ''bud''::text) AS ar_uttekt
           FROM customer_documents
          WHERE ((customer_documents.doc_type = ''reikningur''::text)');
  if e = d then raise exception 'v_stadur_stada: drk fannst ekki'; end if; d := e;
  e := replace(d, 'WHEN (GREATEST(riy.ar, drk.ar, sl.ar) >= (EXTRACT(year FROM CURRENT_DATE))::integer) THEN ''reikningur_an_skyrslu''', 'WHEN (GREATEST(riy.ar, drk.ar_uttekt, sl.ar) >= (EXTRACT(year FROM CURRENT_DATE))::integer) THEN ''reikningur_an_skyrslu''');
  if e = d then raise exception 'v_stadur_stada: stada_ars fannst ekki'; end if; d := e;

  execute 'create or replace view public.v_stadur_stada with (security_invoker=false) as ' || d;

  ------------------------------------------------------------------ v_thjonusta_stada
  d := pg_get_viewdef('public.v_thjonusta_stada'::regclass);
  -- skýrsla/reikningur telur aðeins meðan skjalið er til, á þessum stað og ekki tvítak; búðarsala telur ekki
  e := replace(d, 'WHERE ((stadur_atburdir.tegund = ANY (ARRAY[''skyrsla''::text, ''skyrsla_brunakerfi''::text, ''skodun_brunakerfi''::text]))', 'WHERE (stadur_atburdir.heimild_tafla <> ''customer_documents''::text OR EXISTS (SELECT 1 FROM customer_documents cd WHERE (cd.id)::text = stadur_atburdir.heimild_id AND cd.fyrirtaeki_id = stadur_atburdir.fyrirtaeki_id AND NOT COALESCE(cd.is_duplicate, false))) AND ((stadur_atburdir.tegund = ANY (ARRAY[''skyrsla''::text, ''skyrsla_brunakerfi''::text, ''skodun_brunakerfi''::text]))');
  if e = d then raise exception 'v_thjonusta_stada: sk fannst ekki'; end if; d := e;
  e := replace(d, 'WHERE (((stadur_atburdir.tegund = ''reikningur''::text)', 'WHERE (stadur_atburdir.heimild_tafla <> ''customer_documents''::text OR EXISTS (SELECT 1 FROM customer_documents cd WHERE (cd.id)::text = stadur_atburdir.heimild_id AND cd.fyrirtaeki_id = stadur_atburdir.fyrirtaeki_id AND NOT COALESCE(cd.is_duplicate, false) AND COALESCE(cd.vidskiptategund, ''''::text) <> ''bud''::text)) AND (((stadur_atburdir.tegund = ''reikningur''::text)');
  if e = d then raise exception 'v_thjonusta_stada: rk fannst ekki'; end if; d := e;
  -- dagsetning á tæki gildir aðeins fyrir ár sem á skýrslu eða reikning; annars ræður skjalið
  e := replace(d, 'GREATEST(sk.dags, sko.dags) AS sidasta_skodun', 'CASE
            WHEN t.kerfi <> ''slokkvitaeki''::text THEN GREATEST(sk.dags, sko.dags)
            WHEN GREATEST(sk.ar, rk.ar) IS NULL THEN NULL::date
            WHEN sko.dags IS NOT NULL AND EXTRACT(year FROM sko.dags) = GREATEST(sk.ar, rk.ar) THEN sko.dags
            WHEN sk.ar = GREATEST(sk.ar, rk.ar) AND EXTRACT(year FROM sk.dags) = sk.ar THEN sk.dags
            WHEN rk.ar = GREATEST(sk.ar, rk.ar) AND EXTRACT(year FROM rk.dags) = rk.ar THEN rk.dags
            ELSE make_date(GREATEST(sk.ar, rk.ar), COALESCE(sk.manudur, rk.manudur, t.manudur, 1)::integer, 1)
        END AS sidasta_skodun');
  if e = d then raise exception 'v_thjonusta_stada: sidasta_skodun fannst ekki'; end if; d := e;
  execute 'create or replace view public.v_thjonusta_stada as ' || d;
end $mig$;

-- „Reikningur en engin skýrsla": heimsókn ein og sér telur ekki lengur. Sömu dálkar og áður.
create or replace view public.v_veidin_amber as
 with ar as (select extract(year from current_date)::integer as a),
 skyrsla as (
   select distinct d.fyrirtaeki_id from customer_documents d, ar
   where d.year = ar.a and d.doc_type = any (array['uttektarskyrsla','brunakerfi']) and not coalesce(d.is_duplicate,false) and d.fyrirtaeki_id is not null
 ), reikn as (
   select d.fyrirtaeki_id, max(coalesce(d.doc_date, s.dags)) as dags, max(u.total_devices) as taeki
   from customer_documents d cross join ar
     left join stolpi_reikningar s on s.reikn_nr = regexp_replace(coalesce(d.invoice_number,''), '\D', '', 'g')
     left join uttekt_reikningur_facts u on u.fyrirtaeki_id = d.fyrirtaeki_id and u.invoice_number = d.invoice_number
   where d.year = ar.a and d.doc_type = 'reikningur' and d.vidskiptategund = 'uttekt' and not coalesce(d.is_duplicate,false)
     and d.fyrirtaeki_id is not null and d.invoice_number is not null
     and coalesce(s.stada,'') <> all (array['kreditfaert','kreditreikningur'])
     and coalesce(d.notes,'') !~~* '%FJÖLSTAÐA%'
     and not exists (select 1 from solur k join solur o on o.id = k.credit_of where o.num = d.invoice_number)
   group by d.fyrirtaeki_id
 )
 select cb.id as base_id, f.nafn, f.kennitala, nullif(r.taeki,0) as taeki_skodud, r.dags as sidasta_skodun
 from fyrirtaeki f
   join customers_base cb on cb.id = f.customer_base_id
   join reikn r on r.fyrirtaeki_id = f.id
 where f.deleted_at is null and f.er_i_thjonustu
   and not exists (select 1 from skyrsla s where s.fyrirtaeki_id = f.id);

-- Næturvörður reglunnar: „Skoðað <ár>" í Ársskoðun sem á sér hvorki skýrslu né reikning fer aftur í „Í vinnslu"
-- (field_inspected_year), svo órukkað verk týnist ekki. Allt er skráð í innri.skodun_leidrett. Skrifar aðeins þá reiti.
create table if not exists innri.skodun_leidrett (id bigint generated always as identity primary key, at timestamptz default now(), fyrirtaeki_id bigint, ar integer, nytt_ar integer, fyrra jsonb);

create or replace function public.skodun_samraema(p_prufa boolean default false)
returns table(fyrirtaeki_id bigint, nafn text, var_ar integer, verdur_ar integer)
language plpgsql security definer set search_path to 'public' as $f$
declare ar int := extract(year from current_date)::int; sid bigint; r record; b jsonb;
begin
  select a.id into sid from app_settings a order by a.id limit 1;
  for r in
    select s.fyrirtaeki_id fid, s.nafn n, s.ar_blob, greatest(s.skyrsla_ar, s.par_klarad_ar,
             (select max(d.year) from customer_documents d where d.fyrirtaeki_id = s.fyrirtaeki_id and d.doc_type = 'reikningur'
                and d.vidskiptategund in ('uttekt','ovisst') and not coalesce(d.is_duplicate,false))) as skjal_ar
    from v_stadur_stada s where s.er_i_thjonustu and s.ar_blob = ar and s.stada_ars = 'eftir'
  loop
    fyrirtaeki_id := r.fid; nafn := r.n; var_ar := r.ar_blob; verdur_ar := coalesce(r.skjal_ar, 0);
    if not p_prufa then
      select a.settings->'arsskodun_customers'->(r.fid::text) into b from app_settings a where a.id = sid;
      insert into innri.skodun_leidrett(fyrirtaeki_id, ar, nytt_ar, fyrra) values (r.fid, r.ar_blob, verdur_ar,
        jsonb_build_object('last_year_inspected', b->'last_year_inspected', 'field_inspected_year', b->'field_inspected_year'));
      update app_settings a set settings = jsonb_set(a.settings, array['arsskodun_customers', r.fid::text],
        (a.settings->'arsskodun_customers'->(r.fid::text)) || jsonb_build_object('last_year_inspected', verdur_ar, 'field_inspected_year', ar))
        where a.id = sid;
    end if;
    return next;
  end loop;
end $f$;
revoke all on function public.skodun_samraema(boolean) from public, anon, authenticated;

-- Skjal sem er fært á annan stað tekur atburðinn með sér (bakfyllan skrifar „on conflict do nothing" og sat því eftir).
create or replace function public.stadur_atburdir_fylgja_skjali() returns integer
language plpgsql security definer set search_path to 'public' as $f$
declare n integer;
begin
  update stadur_atburdir a set fyrirtaeki_id = d.fyrirtaeki_id, ar = coalesce(d.year, a.ar)
  from customer_documents d
  where a.heimild_tafla = 'customer_documents' and a.heimild_id = d.id::text and d.fyrirtaeki_id is not null
    and (a.fyrirtaeki_id is distinct from d.fyrirtaeki_id or (d.year is not null and a.ar is distinct from d.year));
  get diagnostics n = row_count; return n;
end $f$;
revoke all on function public.stadur_atburdir_fylgja_skjali() from public, anon, authenticated;

select cron.schedule('skodun-samraema', '52 5 * * *', $$select public.stadur_atburdir_fylgja_skjali(); select count(*) from public.skodun_samraema(false)$$);

------------------------------------------------------------------ Annar hluti, migration 'skodun_reikningur_an_uttektar_telur_ekki'
-- Reikningur úr uttekt_reikningur_facts telur aðeins ef hann er úttektarskjal staðarins eða ber akstur/skýrslugerð
-- (annars búðarsala). Afrit skýrslu telur í v_thjonusta_stada þegar frumritið er á öðrum stað í sama húsi.
do $mig$
declare d text; e text;
begin
  d := pg_get_viewdef('public.v_stadur_stada'::regclass);
  e := regexp_replace(d, '(FROM uttekt_reikningur_facts\s+WHERE \()', '\1(EXISTS (SELECT 1 FROM customer_documents cd WHERE cd.fyrirtaeki_id = uttekt_reikningur_facts.fyrirtaeki_id AND regexp_replace(COALESCE(cd.invoice_number, ''''::text), ''\\D''::text, ''''::text, ''g''::text) = regexp_replace(uttekt_reikningur_facts.invoice_number, ''\\D''::text, ''''::text, ''g''::text) AND COALESCE(cd.vidskiptategund, ''''::text) <> ''bud''::text) OR EXISTS (SELECT 1 FROM reikningslinur l WHERE regexp_replace(l.reikningur_nr, ''\\D''::text, ''''::text, ''g''::text) = regexp_replace(uttekt_reikningur_facts.invoice_number, ''\\D''::text, ''''::text, ''g''::text) AND (l.lysing ~~* ''%akstur%''::text OR l.lysing ~~* ''%skýrslug%''::text))) AND ');
  if e = d then raise exception 'riy fannst ekki'; end if;
  execute 'create or replace view public.v_stadur_stada with (security_invoker=false) as ' || e;

  d := pg_get_viewdef('public.v_thjonusta_stada'::regclass);
  e := regexp_replace(d, 'AND \(NOT COALESCE\(cd\.is_duplicate, false\)\)', 'AND ((NOT COALESCE(cd.is_duplicate, false)) OR (EXISTS (SELECT 1 FROM customer_documents o WHERE (o.id)::text = (cd.dup_of)::text AND o.fyrirtaeki_id IS DISTINCT FROM cd.fyrirtaeki_id)))');
  if e = d then raise exception 'sk is_duplicate fannst ekki'; end if;
  execute 'create or replace view public.v_thjonusta_stada as ' || e;
end $mig$;
