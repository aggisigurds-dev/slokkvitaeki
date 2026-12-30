-- birgdahreyfingar-sjalfvirkar.sql (16.12.2026, verk ed8d1469) — EKKI KEYRT ENN. Keyrsla: Supabase → SQL Editor.
--
-- Appið skráir nú sjálft það sem fer um það (Birgðir, talning, ± Nota, Vörur og þjónusta → /api/birgdir;
-- Innflutningur; Bókhald → bok_faera_birgdalinu). Þessi kveikja nær því sem appið sér ekki: SÖLU
-- (trg_solur_birgdahreyfing), Vörubirgðir í Brunahólfi og bein SQL-skrif. Ekkert er tvískráð:
--   · föll Netlify sem skrá sjálf senda hausinn x-birgdir-skrad → kveikjan sleppir;
--   · föll í grunninum (RPC) skrifa hreyfinguna í SÖMU færslu → kveikjan keyrir í lok færslunnar og finnur hana.
-- Kveikjan kastar ALDREI: sala má aldrei falla vegna birgðasögunnar (sama regla og trg_solur_birgdahreyfing).
--
-- FORSKOÐAÐ 30.12.2026 (enn ókeyrt, bíður svars Agnars á verki ed8d1469). Keyrt utan opnunartíma, sem postgres.
-- Neyðarstopp ÁN töflulása (kveikjurnar standa en gera ekkert):
--   create or replace function public.vorur_birgdir_skra() returns trigger language plpgsql security definer set search_path = public as $$ begin return null; end $$;
--   create or replace function public.solur_birgda_samhengi() returns trigger language plpgsql set search_path = public as $$ begin if tg_op = 'DELETE' then return old; end if; return new; end $$;
-- Full afturköllun (læsir vorur og solur augnablik):
--   begin; set local lock_timeout = '3s';
--   drop trigger if exists trg_vorur_birgdir_skra on public.vorur;
--   drop trigger if exists trg_solur_birgda_samhengi on public.solur;
--   commit;
-- Eftir standa þá viljandi: föllin tvö, víkkaða skorðan og raðir með tegund 'sala' / 'handvirkt'.

begin;
-- Án þessa bíður DDL-ið ótímabundið eftir opinni færslu og öll söluskrif raðast á eftir því (falla á 8 sek.).
set local lock_timeout = '3s';

alter table public.vorur_hreyfingar drop constraint if exists vorur_hreyfingar_tegund_check;
alter table public.vorur_hreyfingar add constraint vorur_hreyfingar_tegund_check
  check (tegund in ('innflutningur', 'innkaup', 'talning', 'leidretting', 'eldra', 'sala', 'handvirkt'));

-- Sala segir til sín áður en birgðirnar hreyfast (stillingin lifir aðeins út færsluna).
create or replace function public.solur_birgda_samhengi() returns trigger
language plpgsql set search_path = public as $$
declare r record;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  perform set_config('birgdir.tegund', 'sala', true);
  perform set_config('birgdir.tilvisun', coalesce(nullif(to_jsonb(r)->>'num', ''), 'sala ' || (to_jsonb(r)->>'id')), true);
  return r;
end $$;

drop trigger if exists trg_solur_birgda_samhengi on public.solur;
create trigger trg_solur_birgda_samhengi
  before insert or update of status, linur or delete on public.solur
  for each row execute function public.solur_birgda_samhengi();

create or replace function public.vorur_birgdir_skra() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  hausar json;
  krofur json;
  hver text;
  teg text;
begin
  begin
    hausar := nullif(current_setting('request.headers', true), '')::json;
    if coalesce(hausar->>'x-birgdir-skrad', '') <> '' then return null; end if;
    if exists (select 1 from vorur_hreyfingar h
                where h.vara_id = new.id and h.created_at = now()
                  and h.birgdir_fyrir is not distinct from old.birgdir
                  and h.birgdir_eftir is not distinct from new.birgdir) then
      return null;
    end if;
    teg := coalesce(nullif(current_setting('birgdir.tegund', true), ''), 'handvirkt');
    krofur := nullif(current_setting('request.jwt.claims', true), '')::json;
    if coalesce(krofur->>'sub', '') ~ '^hub:\d+$' then
      select a.nafn into hver from hub_adgangar a where a.id = substring(krofur->>'sub' from 5)::bigint;
    end if;
    insert into vorur_hreyfingar (vara_id, dags, tegund, magn, birgdir_fyrir, birgdir_eftir, tilvisun, athugasemd, skrad_af)
    values (new.id, current_date, teg, new.birgdir - old.birgdir, old.birgdir, new.birgdir,
            nullif(current_setting('birgdir.tilvisun', true), ''),
            case when teg = 'handvirkt' then nullif(current_setting('request.path', true), '') end,
            coalesce(hver, krofur->>'role'));
  exception when others then
    raise warning 'vorur_birgdir_skra (vara %): %', new.id, sqlerrm;
  end;
  return null;
end $$;

drop trigger if exists trg_vorur_birgdir_skra on public.vorur;
create constraint trigger trg_vorur_birgdir_skra
  after update of birgdir on public.vorur
  deferrable initially deferred
  for each row when (old.birgdir is distinct from new.birgdir)
  execute function public.vorur_birgdir_skra();

revoke all on function public.solur_birgda_samhengi() from public, anon, authenticated;
revoke all on function public.vorur_birgdir_skra() from public, anon, authenticated;

commit;
