-- 27.12.2026 — Neyðarlýsing fær eigin skýrslu (591/592). Agnar: „okkur vantar svona hálfgert skýrsluflipa eins og með brunakerfis,
-- slökkvitækis, sprinkler, fyrir neyðarlýsinguna. Til að geta sett inn myndirnar, fjöldann og allt það“.
--
-- 1. customer_documents má bera doc_type 'neydarlysing' (ár skylt). Skorðurnar byggðar á lifandi skilgreiningu ('adfangareikningur' með).
-- 2. kerfi.skyrslutegund: trg_cd_skyrsla_atburdur gerir skýrsluna að atburði, svo v_thjonusta_stada sýnir „skoðað“.
--    vidskiptategund er VILJANDI tóm: reikningsflokkur neyðarlýsingar er ekki til enn.
-- 3. LOKUÐ fata fyrir myndir úr húsum viðskiptavina; aðeins innskráð starfsfólk. PDF-ið sjálft fer í `samningar` eins og 541/544.
--
-- AFTURKÖLLUN: update kerfi set skyrslutegund=null where kodi='neydarlysing'; drop policy neydarlysing_starfsfolk_les/_inn/_eyda on storage.objects;
--   (fatan og skorðurnar mega standa).
alter table public.customer_documents drop constraint customer_documents_doc_type_check;
alter table public.customer_documents add constraint customer_documents_doc_type_check
  check (doc_type = any (array['samningur','uttektarskyrsla','reikningur','brunakerfi','slokkvikerfi','vatnsudakerfi','stigleidsla','neydarlysing','adfangareikningur']));
alter table public.customer_documents drop constraint customer_documents_year_shape;
alter table public.customer_documents add constraint customer_documents_year_shape
  check (doc_type = 'samningur'
      or (doc_type = any (array['uttektarskyrsla','reikningur','slokkvikerfi','vatnsudakerfi','stigleidsla','neydarlysing','adfangareikningur']) and year is not null)
      or doc_type = 'brunakerfi');
update public.kerfi set skyrslutegund = 'neydarlysing' where kodi = 'neydarlysing' and skyrslutegund is null;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('neydarlysing', 'neydarlysing', false, 10485760, array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
create policy neydarlysing_starfsfolk_les on storage.objects for select to authenticated
  using (bucket_id = 'neydarlysing' and coalesce(auth.jwt() ->> 'rola', '') = any (array['Admin','Starfsmaður','Afgreiðsla']));
create policy neydarlysing_starfsfolk_inn on storage.objects for insert to authenticated
  with check (bucket_id = 'neydarlysing' and coalesce(auth.jwt() ->> 'rola', '') = any (array['Admin','Starfsmaður','Afgreiðsla']));
create policy neydarlysing_starfsfolk_eyda on storage.objects for delete to authenticated
  using (bucket_id = 'neydarlysing' and coalesce(auth.jwt() ->> 'rola', '') = any (array['Admin','Starfsmaður','Afgreiðsla']));

-- ── REIKNINGAR NEYÐARLÝSINGAR (Agnar 27.12.2026: „útreikningsform til að gera reikning eins og er á hinum þjónustunum“) ──
-- solur.source='neydarlysing' (546/591) → vidskiptategund 'neydarlysing' (kveikjan set_vidskiptategund les kerfi.vidskiptategund). Reikningurinn er
-- EIGIN tegund eins og stigleiðsla: parast aldrei sem slökkvitækjaúttekt og telst hvorki úttektarár né úttektarreikningur slökkvitækja.
-- Textaskipti á lifandi skilgreiningum svo ekkert annað í þeim breytist; endurkeyranlegt.
do $do$
declare d text; n text;
begin
  update public.kerfi set vidskiptategund = 'neydarlysing' where kodi = 'neydarlysing' and vidskiptategund is null;
  d := pg_get_functiondef('public.auto_pair_customer_document'::regproc);
  if position('neydarlysing' in d) = 0 then
    n := replace(d, $a$'stigleidsla')$a$, $a$'stigleidsla','neydarlysing')$a$);
    if n = d then raise exception 'auto_pair: mynstur fannst ekki'; end if; execute n;
  end if;
  d := pg_get_functiondef('public.stadur_atburdir_kerfi_merkja'::regproc);
  if position('neydarlysing' in d) = 0 then
    n := replace(replace(d, $a$when 'stigleidsla' then 'stigleidsla'$a$, $a$when 'stigleidsla' then 'stigleidsla' when 'neydarlysing' then 'neydarlysing'$a$), $a$'stigleidsla','slokkvikerfi')$a$, $a$'stigleidsla','neydarlysing','slokkvikerfi')$a$);
    if n = d then raise exception 'merkja: mynstur fannst ekki'; end if; execute n;
  end if;
  d := pg_get_viewdef('public.v_thjonusta_stada'::regclass);
  if position('neydarlysing' in d) = 0 then
    n := replace(d, $a$'stigleidsla'::text, 'slokkvikerfi'::text$a$, $a$'stigleidsla'::text, 'neydarlysing'::text, 'slokkvikerfi'::text$a$);
    if n = d then raise exception 'v_thjonusta_stada: mynstur fannst ekki'; end if; execute 'create or replace view public.v_thjonusta_stada as ' || n;
  end if;
  d := pg_get_viewdef('public.v_solur_uttektarreikningar'::regclass);
  if position('neydarlysing' in d) = 0 then
    n := replace(d, $a$'stigleidsla'::text])$a$, $a$'stigleidsla'::text, 'neydarlysing'::text])$a$);
    if n = d then raise exception 'v_solur_uttektarreikningar: mynstur fannst ekki'; end if; execute 'create or replace view public.v_solur_uttektarreikningar as ' || n;
  end if;
  d := pg_get_viewdef('public.v_stadur_stada'::regclass);
  if position($a$'stigleidsla'::text, 'neydarlysing'::text])$a$ in d) = 0 then
    n := replace(d, $a$'stigleidsla'::text])$a$, $a$'stigleidsla'::text, 'neydarlysing'::text])$a$);
    if n = d then raise exception 'v_stadur_stada: mynstur fannst ekki'; end if; execute 'create or replace view public.v_stadur_stada with (security_invoker=false) as ' || n;
  end if;
end $do$;
