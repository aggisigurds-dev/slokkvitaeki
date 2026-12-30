-- 30.11.2026 — Skýrsla nýrrar þjónustutegundar verður að atburði gegnum kerfi.skyrslutegund (docs/GAGNALIKAN.md R3, R4)
--
-- TILEFNI: Agnar 30.11.2026 bað um skýrsluform fyrir stigleiðslu („síðan vantar eitthvað skýrsluform líka"). Við smíðina mældist
-- að loforð stjórnarskrárinnar („Skýrsla fær kerfi í stadur_atburdir gegnum skyrslutegund kerfisins") stóðst aðeins fyrir tvær
-- tegundir: stadur_atburdir_bakfylla() las doc_type in ('uttektarskyrsla','brunakerfi') og kerfi.skyrslutegund var tómt fyrir
-- allt annað. Úðakerfisskýrsla úr 539 (doc_type 'vatnsudakerfi') varð því aldrei að atburði: v_thjonusta_stada sýndi aldrei
-- „skoðað" og árskassarnir í Rekstrarfélögum (175) hefðu aldrei fengið grænt hak — hvorki fyrir úðakerfi né stigleiðslu.
--
-- HVAÐ:
--   1. customer_documents má bera doc_type 'stigleidsla' (ár skylt, eins og 'vatnsudakerfi').
--   2. kerfi.skyrslutegund sett fyrir vatnsudakerfi, stigleidsla og slokkvikerfi_eldhus — vörpunin er gögn, ekki kóði.
--      stigleidsla.sjalfstaed = true: hún er eigin þjónusta með eigin heimsókn (Center Hotels, des.). Enginn lesari les dálkinn.
--   3. Kveikja á customer_documents heldur atburðinum samstiga skýrsluröðinni STRAX (ný röð, breyttur dagur, eydd röð) fyrir
--      tegundir sem kerfi vísar á — nema gömlu tvær (uttektarskyrsla, brunakerfi), sem halda sinni næturbakfyllingu óbreyttri.
--      Reikningar og samningar kalla fallið aldrei (WHEN á kveikjunni), svo reikningaleiðin út er ósnert.
--      Kveikjan stöðvar ALDREI vistun: villa í speglun fellur niður (R7, ALLTAF LEYFA VISTUN).
--   4. Næturbakfyllingin fær sama almenna lið til vara (sjálfsheilun).
--
-- AFTURKÖLLUN:
--   drop trigger if exists trg_cd_skyrsla_atburdur on customer_documents;
--   drop trigger if exists trg_cd_skyrsla_atburdur_eytt on customer_documents;
--   drop function if exists cd_skyrsla_atburdur();
--   delete from stadur_atburdir where tegund='skyrsla' and heimild_tafla='customer_documents' and kerfi in ('vatnsudakerfi','stigleidsla','slokkvikerfi_eldhus');
--   update kerfi set skyrslutegund=null where kodi in ('vatnsudakerfi','stigleidsla','slokkvikerfi_eldhus'); update kerfi set sjalfstaed=false where kodi='stigleidsla';
--   (CHECK-skorðurnar mega standa; til að þrengja þær aftur þarf engin 'stigleidsla'-röð að vera til.)
--   Liðurinn í stadur_atburdir_bakfylla() er skaðlaus án vörpunar (les ekkert þegar skyrslutegund er tóm).

-- 1 ─ doc_type
alter table public.customer_documents drop constraint customer_documents_doc_type_check;
alter table public.customer_documents add constraint customer_documents_doc_type_check
  check (doc_type = any (array['samningur','uttektarskyrsla','reikningur','brunakerfi','slokkvikerfi','vatnsudakerfi','stigleidsla']));
alter table public.customer_documents drop constraint customer_documents_year_shape;
alter table public.customer_documents add constraint customer_documents_year_shape
  check (doc_type = 'samningur'
      or (doc_type = any (array['uttektarskyrsla','reikningur','slokkvikerfi','vatnsudakerfi','stigleidsla']) and year is not null)
      or doc_type = 'brunakerfi');

-- 2 ─ vörpunin er gögn
update public.kerfi set skyrslutegund = 'vatnsudakerfi' where kodi = 'vatnsudakerfi' and skyrslutegund is null;
update public.kerfi set skyrslutegund = 'stigleidsla', sjalfstaed = true where kodi = 'stigleidsla' and skyrslutegund is null;
update public.kerfi set skyrslutegund = 'slokkvikerfi' where kodi = 'slokkvikerfi_eldhus' and skyrslutegund is null;

-- 3 ─ kveikjan
create or replace function public.cd_skyrsla_atburdur()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare k text; r public.customer_documents;
begin
  begin
    if TG_OP = 'DELETE' then r := OLD; else r := NEW; end if;
    select kodi into k from kerfi where skyrslutegund = r.doc_type and kodi not in ('slokkvitaeki','brunavidvorunarkerfi') order by rod limit 1;
    if k is null then return null; end if;
    if TG_OP = 'DELETE' or r.fyrirtaeki_id is null or r.doc_date is null then
      delete from stadur_atburdir where tegund = 'skyrsla' and heimild_tafla = 'customer_documents' and heimild_id = r.id::text;
      return null;
    end if;
    insert into stadur_atburdir (fyrirtaeki_id, kerfi, tegund, dags, ar, manudur, heimild, heimild_tafla, heimild_id, gogn)
    values (r.fyrirtaeki_id, k, 'skyrsla', r.doc_date, coalesce(r.year, extract(year from r.doc_date)::int), extract(month from r.doc_date)::smallint,
            'skyrsla', 'customer_documents', r.id::text,
            jsonb_build_object('drive_file_id', r.drive_file_id, 'file_name', r.file_name, 'is_duplicate', coalesce(r.is_duplicate,false), 'found_by', r.found_by))
    on conflict (tegund, heimild_tafla, heimild_id) do update
      set fyrirtaeki_id = excluded.fyrirtaeki_id, kerfi = excluded.kerfi, dags = excluded.dags, ar = excluded.ar, manudur = excluded.manudur, gogn = excluded.gogn;
  exception when others then
    raise warning 'cd_skyrsla_atburdur: % (doc %)', sqlerrm, coalesce(r.id::text, '?');   -- speglun má aldrei stöðva vistun
  end;
  return null;
end $$;
revoke all on function public.cd_skyrsla_atburdur() from public, anon, authenticated;

drop trigger if exists trg_cd_skyrsla_atburdur on public.customer_documents;
create trigger trg_cd_skyrsla_atburdur
  after insert or update of doc_type, doc_date, year, fyrirtaeki_id, is_duplicate on public.customer_documents
  for each row when (new.doc_type not in ('reikningur','samningur','uttektarskyrsla','brunakerfi'))
  execute function public.cd_skyrsla_atburdur();
drop trigger if exists trg_cd_skyrsla_atburdur_eytt on public.customer_documents;
create trigger trg_cd_skyrsla_atburdur_eytt
  after delete on public.customer_documents
  for each row when (old.doc_type not in ('reikningur','samningur','uttektarskyrsla','brunakerfi'))
  execute function public.cd_skyrsla_atburdur();

-- 5 ─ þær skýrslur sem þegar eru til (tvær eldhússkýrslur frá sept. 2026) fá atburð núna; næturkeyrslan heldur þessu við (liður 4)
insert into public.stadur_atburdir (fyrirtaeki_id, kerfi, tegund, dags, ar, manudur, heimild, heimild_tafla, heimild_id, gogn)
select d.fyrirtaeki_id, k.kodi, 'skyrsla', d.doc_date, coalesce(d.year, extract(year from d.doc_date)::int), extract(month from d.doc_date)::smallint,
       'skyrsla', 'customer_documents', d.id::text,
       jsonb_build_object('drive_file_id', d.drive_file_id, 'file_name', d.file_name, 'is_duplicate', coalesce(d.is_duplicate,false), 'found_by', d.found_by)
from public.customer_documents d join public.kerfi k on k.skyrslutegund = d.doc_type and k.kodi not in ('slokkvitaeki','brunavidvorunarkerfi')
where d.fyrirtaeki_id is not null and d.doc_date is not null
on conflict (tegund, heimild_tafla, heimild_id) do nothing;

-- 4 ─ næturbakfyllingin (05:45) fær almennan lið: hver skýrslutegund sem kerfi vísar á, nema gömlu tvær sem eiga sinn lið efst.
--     Fallið er endurskilgreint með viðbót aftast (óbreytt að öðru leyti) — þess vegna DO-blokk en ekki afrit af 100 línum.
do $do$
declare def text; nytt text;
begin
  def := pg_get_functiondef('public.stadur_atburdir_bakfylla'::regproc);
  if def like '%skyrsla_kerfi%' then return; end if;   -- þegar komið
  nytt := regexp_replace(def, E'(atburdur := ''thjonusta_taeki''; nyjar := n; return next;)\\s+return;',
    E'\\1\n\n' ||
    E'  insert into stadur_atburdir (fyrirtaeki_id, kerfi, tegund, dags, ar, manudur, heimild, heimild_tafla, heimild_id, gogn)\n' ||
    E'  select d.fyrirtaeki_id, k.kodi, ''skyrsla'', d.doc_date, coalesce(d.year, extract(year from d.doc_date)::int), extract(month from d.doc_date)::smallint,\n' ||
    E'         ''skyrsla'', ''customer_documents'', d.id::text,\n' ||
    E'         jsonb_build_object(''drive_file_id'', d.drive_file_id, ''file_name'', d.file_name, ''is_duplicate'', coalesce(d.is_duplicate,false), ''found_by'', d.found_by)\n' ||
    E'  from customer_documents d join kerfi k on k.skyrslutegund = d.doc_type and k.kodi not in (''slokkvitaeki'',''brunavidvorunarkerfi'')\n' ||
    E'  where d.fyrirtaeki_id is not null and d.doc_date is not null\n' ||
    E'  on conflict (tegund, heimild_tafla, heimild_id) do nothing;\n' ||
    E'  get diagnostics n = row_count; atburdur := ''skyrsla_kerfi''; nyjar := n; return next;\n' ||
    E'  return;');
  if nytt = def then raise exception 'stadur_atburdir_bakfylla: endirinn fannst ekki, fallið óbreytt'; end if;
  execute nytt;
end $do$;
