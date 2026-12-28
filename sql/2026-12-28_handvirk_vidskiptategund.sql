-- KEYRT 28.12.2026 (apply_migration handvirk_vidskiptategund) eftir óháðan yfirlestur; afrit backup_20261228_solur_tegund.
-- Handskráð vidskiptategund á sölu má aldrei yfirskrifast sjálfkrafa (Charlize 3073, 28.12.2026).
--
-- RÓT: set_vidskiptategund() keyrir líka við UPDATE OF greitt_med, source, linur, is_credit og endurreiknaði tegundina
-- þótt hún hefði verið valin með hendi (Bókhalds yfirlit, ársreitur, Gera reikning). Línubreyting henti valinu. Við INSERT
-- var skýr tegund líka yfirskrifuð, sem 494/548 unnu á móti með seinni UPDATE.
--
-- LAUSN: dálkurinn solur.vidskiptategund_handvirk. Hann verður satt þegar vidskiptategund er skrifuð (UPDATE OF, líka
-- með óbreyttu gildi) eða send með INSERT, og þá endurreiknar gikkurinn aldrei. Tegundin hreinsuð (null) = aftur sjálfvirk.
--
-- SJÁLFVIRK LEIÐRÉTTING (backfill, viðgerð) telst annars handskráning. Eftir slíka uppfærslu þarf SÉR setningu:
--   update public.solur set vidskiptategund_handvirk = false where id in (…);
--
-- KEYRSLA: öll skráin í einu (ein færsla). Prófað á undan án þess að snerta lifandi töflur:
--   node sql/prof/keyra.cjs sql/2026-12-28_handvirk_vidskiptategund.sql sql/prof/handvirk_vidskiptategund.prof.sql

alter table public.solur add column if not exists vidskiptategund_handvirk boolean not null default false;

comment on column public.solur.vidskiptategund_handvirk is
  'Satt = vidskiptategund er skráð af notanda eða flæði og set_vidskiptategund endurreiknar hana aldrei.';

-- Raðir sem víkja þegar frá sjálfvirku afleiðslunni eru skráning okkar (18 mældar 28.12.2026, engin kreditröð).
-- Snertir aðeins flaggið, svo gikkurinn á tegundina keyrir ekki.
alter table public.solur disable trigger solur_touch_updated_at_trg;

update public.solur s set vidskiptategund_handvirk = true
 where coalesce(s.vidskiptategund, '') not in ('', 'ovisst')
   and coalesce(s.is_credit, false) = false
   and s.vidskiptategund is distinct from (case
        when lower(coalesce(s.greitt_med, '')) in ('kort','reidufe','pening','reiðufé') then 'bud'
        when s.source like 'utkall-%' then 'bud'
        when s.source in ('slokkvikerfi','brunakerfi','uttekt') then s.source
        when s.source is not null and exists (select 1 from public.kerfi k where k.vidskiptategund = s.source) then s.source
        else public.vidskiptategund_ur_linum(s.linur)
      end);

alter table public.solur enable trigger solur_touch_updated_at_trg;

--§FOLL-BYRJAR§
create or replace function public.vidskiptategund_merkja_handvirka()
 returns trigger
 language plpgsql
as $function$
begin
  -- Gikkurinn keyrir aðeins þegar vidskiptategund er í SET: það er skráning, líka þótt gildið sé óbreytt.
  new.vidskiptategund_handvirk := coalesce(new.vidskiptategund, '') not in ('', 'ovisst');
  return new;
end $function$;

-- Sama fall og 04.12.2026 (2026-12-04_utkall_er_sala.sql + 2026-12-02_reikningstegund_ur_kerfi.sql, lesið lifandi 28.12)
-- að viðbættu flagginu.
create or replace function public.set_vidskiptategund()
 returns trigger
 language plpgsql
as $function$
declare
  v_teg text;
  v_num text;
begin
  if tg_op = 'UPDATE' and new.vidskiptategund is distinct from old.vidskiptategund then
    return new;
  end if;

  -- Tegund send með nýrri sölu (Gera reikning, Viðbótarkarfa) er skráning. Kreditreikningur fylgir alltaf frumritinu.
  if tg_op = 'INSERT' and coalesce(new.vidskiptategund, '') not in ('', 'ovisst') and new.is_credit is not true then
    new.vidskiptategund_handvirk := true;
  end if;

  if new.is_credit is true and new.customer_base_id is not null then
    select s.vidskiptategund, s.num into v_teg, v_num
    from solur s
    where s.customer_base_id = new.customer_base_id
      and s.id is distinct from new.id
      and coalesce(s.is_credit, false) = false
      and round(s.samtals::numeric) = -round(new.samtals::numeric)
      and s.created_at <= coalesce(new.created_at, now())
    order by s.created_at desc
    limit 1;
    if v_num is not null and new.kredit_a is null then
      new.kredit_a := v_num;
    end if;
    if v_teg is not null and new.vidskiptategund_handvirk is not true then
      new.vidskiptategund := v_teg;
      return new;
    end if;
  end if;

  if new.vidskiptategund_handvirk is true then
    return new;
  end if;

  if lower(coalesce(new.greitt_med,'')) in ('kort','reidufe','pening','reiðufé') then
    new.vidskiptategund := 'bud';
  elsif new.source like 'utkall-%' then
    new.vidskiptategund := 'bud';
  elsif new.source = 'slokkvikerfi' then
    new.vidskiptategund := 'slokkvikerfi';
  elsif new.source = 'brunakerfi' then
    new.vidskiptategund := 'brunakerfi';
  elsif new.source = 'uttekt' then
    new.vidskiptategund := 'uttekt';
  elsif new.source is not null and exists (select 1 from kerfi k where k.vidskiptategund = new.source) then
    new.vidskiptategund := new.source;
  else
    new.vidskiptategund := vidskiptategund_ur_linum(new.linur);
  end if;
  return new;
exception when others then
  return new;
end $function$;

-- Nafnið raðast á undan trg_vidskiptategund, svo flaggið er komið þegar tegundin er reiknuð.
drop trigger if exists trg_handvirk_vidskiptategund on public.solur;
create trigger trg_handvirk_vidskiptategund before update of vidskiptategund on public.solur
  for each row execute function public.vidskiptategund_merkja_handvirka();

drop trigger if exists trg_vidskiptategund on public.solur;
create trigger trg_vidskiptategund before insert or update of greitt_med, source, linur, is_credit on public.solur
  for each row execute function public.set_vidskiptategund();
--§FOLL-ENDAR§

-- AFTURKÖLLUN (dálkurinn má standa; engin tegund breyttist við keyrsluna):
--   drop trigger if exists trg_handvirk_vidskiptategund on public.solur;
--   drop function if exists public.vidskiptategund_merkja_handvirka();
--   og keyra sql/2026-12-04_utkall_er_sala.sql EINA (kerfis-greinin er þegar í henni).
--   EKKI keyra 2026-12-02_reikningstegund_ur_kerfi.sql aftur: hún stöðvast á villu.
