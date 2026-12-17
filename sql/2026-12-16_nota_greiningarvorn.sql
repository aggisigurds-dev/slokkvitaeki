-- Minnisreiturinn (fyrirtaeki.banner_note = plan_note, „Ferðanóta") er stutt úttektarminni starfsfólks, ekki geymsla
-- greininga. 14.–15.12.2026 skrifaði sjálfvirk teikningalestrarlota (bein SQL-skrif, enginn kóði í repóinu) samantekt
-- búnaðargreiningar í reitinn á 73 stöðum (verk 33ca813b). Textinn var færður orðrétt í bunadargreining.athugasemdir;
-- upprunalegu gildin eru í innri.backup_20261216_nota_greining.
--
-- Vörnin hafnar slíkum texta hvaðan sem hann kemur (appið, PostgREST, SQL) og segir hvert hann á að fara.
-- 120 stafa gólfið hleypir stuttum minnispunktum um sömu hluti í gegn. Mælt 16.12.2026: mynstrið hittir þá 73 og
-- engan texta sem manneskja hefur skrifað í reitinn (núgildandi gildi og öll eldri í audit_vernd).
-- Heitið raðast á undan trg_fyrirtaeki_nota_samstilling, svo það sér gildið sem skrifarinn setti.
--
-- Slökkva (t.d. til að endurheimta úr afritinu):
--   drop trigger trg_fyrirtaeki_nota_greiningarvorn on public.fyrirtaeki;

create or replace function public.fyrirtaeki_nota_greiningarvorn()
returns trigger
language plpgsql
set search_path = public
as $vorn$
declare
  monstur constant text := 'Líklegar staðsetningar|staðsetningar skv\. texta|fundust í lesnum texta|skoðuð blöð|skráður búnaður|búnaður skráður á þetta fyrirtæki|brunavarnalýsing|byggingarlýsing|slökkvitæki \(áætlað\)|skv\. ÍST EN|skráningartafla [0-9]{4}';
  banner text := new.banner_note;
  plan text := new.plan_note;
begin
  -- aðeins reitur sem er að breytast er skoðaður
  if tg_op = 'UPDATE' then
    if new.banner_note is not distinct from old.banner_note then banner := null; end if;
    if new.plan_note is not distinct from old.plan_note then plan := null; end if;
  end if;
  if (length(banner) >= 120 and banner ~* monstur) or (length(plan) >= 120 and plan ~* monstur) then
    raise exception 'Búnaðargreiningartexti á ekki heima í minnisreit fyrirtækisins (banner_note/plan_note).'
      using errcode = 'check_violation',
            hint = 'Skrifaðu hann í bunadargreining.athugasemdir á sama stað. Minnisreiturinn er stutt úttektarminni starfsfólks.';
  end if;
  return new;
end
$vorn$;

drop trigger if exists trg_fyrirtaeki_nota_greiningarvorn on public.fyrirtaeki;
create trigger trg_fyrirtaeki_nota_greiningarvorn
  before insert or update of banner_note, plan_note on public.fyrirtaeki
  for each row execute function public.fyrirtaeki_nota_greiningarvorn();
