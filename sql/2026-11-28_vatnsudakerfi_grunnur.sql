-- Úðaslökkvikerfi (vatnsudakerfi) í gagnagrunninum (28.11.2026)
--
-- 28.11.2026 varð `vatnsudakerfi` nýr reikningaflokkur (solur.vidskiptategund og customer_documents.vidskiptategund),
-- EKKI endurnefning á `brunakerfi`, og Agnar valdi um kvöldið að hann fengi eigin tekjuflokk (16). Kóðinn beggja
-- vefja þekkir flokkinn (Slökkvitæki ab9e6784, Brunahólf e13d369) — gagnagrunnurinn ekki. Eini reikningurinn í
-- flokknum er R-001236 (Bílabúð Benna, Fiskislóð 41, skjal 10361); hann er ekki í pari í dag.
--
-- TVENNT í grunninum vissi ekki af tegundinni:
--
-- 1) auto_pair_customer_document (gikkur á customer_documents): reikningur með tegund 'vatnsudakerfi' fór í
--    „varfærnu leiðina" og myndaði `uttekt`-par (vantar_skyrslu) hjá kúnna sem á aðeins þann eina reikning ársins —
--    úðakerfissala leit þá út eins og órukkuð slökkvitækjaskoðun í Ársskoðun/199.
--    SANNREYNT 28.11.2026 á Test fyrirtæki 1404 (rollback): reikningsskjal 'vatnsudakerfi' → 1 par, uttekt, vantar_skyrslu.
--    Nú parast hann ALDREI sjálfkrafa (sama regla og 'bud' og 'slokkvikerfi', sjá sql/slokkvikerfi_reikningur.sql)
--    og er losaður úr úttektarpari fái skjalið tegundina síðar (+teg_breyting). Skýrslutegundin er eigin flokkur,
--    svo brunakerfisskýrsla parast ekki við hann heldur. Tekjur (_unnid-sl.cjs) finna skýrsluna eftir stað + dagsetningu.
--
-- 2) CHECK-reglurnar customer_documents_doc_type_check og customer_documents_year_shape leyfðu ekki
--    doc_type = 'vatnsudakerfi'. _unnid-sl.cjs (SKYRSLA_TEGUND), tekjur-beint.cjs og _sl-lestur.cjs lesa þegar þá
--    tegund sem skoðunarskýrslu úðaslökkvikerfis; þar til hún er leyfð telst hver úðakerfissala á söludegi, flögguð
--    „án skýrslu". Ár er skylt eins og hjá 'slokkvikerfi' (skýrsla per ár; 199 lyklar á ár) — ekki eins og hjá
--    'brunakerfi', sem fékk undanþágu 15.07.2026 áður en árið var lesið úr skjölunum.
--    auto_pair hunsar aðrar tegundir en reikningur/uttektarskyrsla/brunakerfi, svo úðakerfisskýrsla getur ALDREI
--    orðið falskt úttektarpar. document_pairs.service_type er ÓBREYTT (uttekt/brunakerfi) — flokkurinn parast ekki.
--
-- Hver breyting á fallinu er textaskipti í núverandi falli; finnist textinn ekki stöðvast keyrslan (ekkert
-- breytist hljóðlaust). Keyrt með Supabase apply_migration eftir samþykki Agnars.

do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.auto_pair_customer_document'::regproc);

  -- a) Snemm-skilin: úðakerfissala parast aldrei sjálfkrafa (eins og búð og slökkvikerfi).
  n := replace(d,
    $a$  if new.doc_type = 'reikningur' and v_teg in ('bud','slokkvikerfi') then$a$,
    $a$  if new.doc_type = 'reikningur' and v_teg in ('bud','slokkvikerfi','vatnsudakerfi') then$a$);
  if n = d then raise exception 'auto_pair: bud/slokkvikerfi-reglan fannst ekki — engu breytt'; end if;
  d := n;

  -- b) Losun við tegundarbreytingu: reikningur sem fær tegundina síðar losnar úr pari af rangri tegund.
  n := replace(d,
    $a$and v_teg in ('bud','brunakerfi','uttekt','slokkvikerfi') then$a$,
    $a$and v_teg in ('bud','brunakerfi','uttekt','slokkvikerfi','vatnsudakerfi') then$a$);
  if n = d then raise exception 'auto_pair: losunar-skilyrðið fannst ekki — engu breytt'; end if;
  d := n;

  -- c) Úttektarpar sem vísar á úðakerfisreikning er losað (status → vantar_reikning / vantar_skyrslu).
  n := replace(d,
    $a$(p.service_type = 'uttekt'     and v_teg in ('bud','brunakerfi','slokkvikerfi'))$a$,
    $a$(p.service_type = 'uttekt'     and v_teg in ('bud','brunakerfi','slokkvikerfi','vatnsudakerfi'))$a$);
  if n = d then raise exception 'auto_pair: úttektarpar-losunin fannst ekki — engu breytt'; end if;

  execute n;
end $$;
-- Brunakerfispar sem vísar á úðakerfisreikning (p.service_type = 'brunakerfi') er EKKI losað hér — það er utan
-- beiðninnar; valkvæð viðbót í sql/2026-11-28_vatnsudakerfi_grunnur_valkvaett.sql (d) ef Agnar vill.

-- Skoðunarskýrsla úðaslökkvikerfis: doc_type = 'vatnsudakerfi' (ár skylt, eins og slokkvikerfi).
alter table public.customer_documents drop constraint if exists customer_documents_doc_type_check;
alter table public.customer_documents add constraint customer_documents_doc_type_check
  check (doc_type = any (array['samningur'::text, 'uttektarskyrsla'::text, 'reikningur'::text, 'brunakerfi'::text, 'slokkvikerfi'::text, 'vatnsudakerfi'::text]));

alter table public.customer_documents drop constraint if exists customer_documents_year_shape;
alter table public.customer_documents add constraint customer_documents_year_shape
  check ((doc_type = 'samningur'::text)
      or ((doc_type = any (array['uttektarskyrsla'::text, 'reikningur'::text, 'slokkvikerfi'::text, 'vatnsudakerfi'::text])) and (year is not null))
      or (doc_type = 'brunakerfi'::text));

-- Sannprófun eftir keyrslu (lesaðeins):
--   select pg_get_functiondef('public.auto_pair_customer_document'::regproc) ~ 'vatnsudakerfi';   -- true
--   select pg_get_constraintdef(oid) from pg_constraint where conname in ('customer_documents_doc_type_check','customer_documents_year_shape');
-- Próf á Test fyrirtæki 1404 (rollback í DO-blokk): reikningsskjal 'vatnsudakerfi' → 0 pör.
