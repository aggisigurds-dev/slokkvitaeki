-- Verk a23bf402 (17.12.2026). ÓKEYRT — bíður samþykkis Agnars (Supabase apply_migration).
--
-- Par losnar frá skýrslu sem verður afrit eða er færð á annan stað/ár.
--
-- Mælt 10.11.2026: 70 pör hvíldu á skýrslu merktri is_duplicate og 33 bentu á skýrslu annars félags. Parið stóð þá
--   sem vantar_reikning/klarad á (félag, ár) sem á ekki skýrsluna — falskt „órukkað" eða falskt grænt.
-- RÓTIN: auto_pair_customer_document() býr til pör við insert/update en losar aldrei skýrslu úr pari þegar skjalið
--   er merkt afrit eða fært. Fallið hlustar auk þess ekki á fyrirtaeki_id. Skilgreining þess er ekki í repóinu
--   (aðeins textaskipti), svo þessi lagfæring snertir það EKKI — ný, sjálfstæð kveikja í staðinn.
--
-- REGLAN — miðað við BREYTINGUNA, ekki núverandi ósamræmi:
--   a) is_duplicate fer úr false/null í true              → öll pör sem bera skjalið sem skýrslu losna.
--   b) fyrirtaeki_id breytist                              → pör á GAMLA staðnum (p.fyrirtaeki_id = old) losna.
--   c) year breytist                                       → pör á GAMLA árinu (p.year = old) losna.
--   Pör sem standa þegar á öðrum stað en skjalið snerta þetta ekki: 21 af þeim 33 eru systurstaðir rekstrarfélaga
--   (ekki villa, flokkun 10.11.2026). Gömlu pörin 70+33 eru gagnaleiðrétting, utan þessarar skrár (sjá neðst).
--
-- LOSUN = UPDATE, engu eytt (sama venja og sql/2026-09-15_para_tegund_erfd.sql):
--   report_doc_id = null · status klarad/vantar_reikning → vantar_skyrslu (aðrar stöður óbreyttar) ·
--   matched_by += '+skyrsla_losud' · reikningurinn (invoice_doc_id, solur_id) stendur. Gamla röðin fer fyrst í
--   audit_vernd (table_name 'document_pairs', op 'UPDATE'); document_pairs hefur engan audit-gikk.
--   Par án reiknings stendur eftir tómt sem vantar_skyrslu — sýnirnar telja aðeins 'klarad', og tómt par segir
--   ekki lengur „skýrsla komin, reikning vantar".
--
-- RÖÐ: kveikjan heitir trg_aa_… svo hún keyri á undan trg_auto_pair_customer_document (sama tímasetning keyrir í
--   stafrófsröð). Pörunin sér því skýrsluna lausa og getur parað hana á nýja árinu.
--
-- Kastar ekki af ásetningi; villa í losuninni stöðvar þó uppfærslu skjalsins (sama færsla).

create or replace function public.losa_par_skyrslu_afrit_faert()
returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare
  p public.document_pairs%rowtype;
  v_afrit boolean := coalesce(new.is_duplicate, false) and not coalesce(old.is_duplicate, false);
  v_stadur boolean := old.fyrirtaeki_id is distinct from new.fyrirtaeki_id;
  v_ar boolean := old.year is distinct from new.year;
begin
  for p in
    select * from public.document_pairs d
     where d.report_doc_id = new.id
       and (v_afrit
            or (v_stadur and d.fyrirtaeki_id is not distinct from old.fyrirtaeki_id)
            or (v_ar and d.year is not distinct from old.year))
     for update
  loop
    insert into audit_vernd (table_name, op, row_id, old_row)
    values ('document_pairs', 'UPDATE', p.id::text, to_jsonb(p));

    update public.document_pairs
       set report_doc_id = null,
           status = case when status in ('klarad', 'vantar_reikning') then 'vantar_skyrslu' else status end,
           matched_by = coalesce(matched_by, '') || '+skyrsla_losud',
           updated_at = now()
     where id = p.id;
  end loop;
  return new;
end
$function$;

drop trigger if exists trg_aa_losa_par_skyrslu on public.customer_documents;
create trigger trg_aa_losa_par_skyrslu
  after update of is_duplicate, fyrirtaeki_id, year on public.customer_documents
  for each row
  when ((coalesce(new.is_duplicate, false) and not coalesce(old.is_duplicate, false))
        or old.fyrirtaeki_id is distinct from new.fyrirtaeki_id
        or old.year is distinct from new.year)
  execute function public.losa_par_skyrslu_afrit_faert();

-- ── Prófun (afturkölluð færsla, á prófunarfélagi — gera áður en keyrt er á alvöru) ───────────────────────────
-- begin;
--   -- T1 skýrsla í pari merkt afrit → parið missir skýrsluna, klarad → vantar_skyrslu, reikningur stendur
--   update customer_documents set is_duplicate = true where id = <skýrsla í klarad-pari prófunarfélags>;
--   select id, report_doc_id, invoice_doc_id, status, matched_by from document_pairs where id = <parið>;
--   -- T2 skýrsla færð á annan stað → par gamla staðarins losnar; par sem stóð á öðrum stað óbreytt
--   -- T3 árinu breytt → par gamla ársins losnar, auto_pair getur parað á nýja árinu
--   -- T4 annar dálkur breytist (t.d. title) → kveikjan keyrir ekki
--   select count(*) from audit_vernd where table_name = 'document_pairs' and changed_at > now() - interval '1 minute';
-- rollback;
--
-- ── Staðfesting eftir keyrslu (lesið) ─────────────────────────────────────────────────────────────────────
-- select tgname, pg_get_triggerdef(oid) from pg_trigger
--  where tgrelid = 'public.customer_documents'::regclass and not tgisinternal order by tgname;
--    → trg_aa_losa_par_skyrslu á undan trg_auto_pair_customer_document
-- Ný pör á afriti eiga ekki að bætast við talninguna frá 10.11.2026 (70 / 33):
-- select count(*) from document_pairs p join customer_documents d on d.id = p.report_doc_id where d.is_duplicate;
-- select count(*) from document_pairs p join customer_documents d on d.id = p.report_doc_id
--  where d.fyrirtaeki_id is distinct from p.fyrirtaeki_id;
--
-- ── Gömlu pörin (lið 1 verksins) — EKKI hér ──────────────────────────────────────────────────────────────
-- Kveikjan grípur aðeins NÝJAR breytingar. Pörin sem flokkuð voru 10.11.2026 (11 falskt klárað, 34 falskt
-- „reikning vantar") þarf að losa sérstaklega, hvert fyrir sig eftir að Stólpa-reikningur félagsins það ár hefur
-- verið skoðaður (afritsraðirnar eru flestar skráarlausar — dup_of getur verið rangt). Gagnaskrif, ekki kóði.
--
-- ── Afturköllun ──────────────────────────────────────────────────────────────────────────────────────────
-- drop trigger trg_aa_losa_par_skyrslu on public.customer_documents;
-- drop function public.losa_par_skyrslu_afrit_faert();
-- Losuð pör:
-- update document_pairs p
--    set report_doc_id = (a.old_row->>'report_doc_id')::bigint, status = a.old_row->>'status',
--        matched_by = a.old_row->>'matched_by', updated_at = now()
--   from audit_vernd a
--  where a.table_name = 'document_pairs' and a.row_id = p.id::text
--    and a.old_row ? 'report_doc_id' and p.matched_by like '%+skyrsla_losud';
