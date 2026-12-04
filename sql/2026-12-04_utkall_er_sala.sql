-- 2026-12-04 — Útkall telst SALA (vidskiptategund 'bud'), aldrei ársskoðun.
--
-- 548 Gera reikning stofnar útkallsdrög með source 'utkall-<kerfi>' (utkall-brunakerfi, utkall-vatnsudakerfi, …).
-- Án þessarar greinar féll slík sala í vidskiptategund_ur_linum(linur): útkall ber nær alltaf Akstur-línu, svo hún varð
-- 'ovisst' — og 187/199/190/auto_pair lesa 'ovisst' sem slökkvitækjaúttekt ársins (blár/grænn ársreitur, „búið" á
-- ÞjónustuVerkstæði, pörun við úttektarskýrslu). Með Skýrslugerð-línu varð hún 'uttekt'. Kerfistegund ('brunakerfi',
-- 'vatnsudakerfi', …) væri líka röng: 388 og gatt.cjs lesa hana sem ársreikning kerfisins.
-- 'bud' er eina tegundin sem allir skoðunarlesendur sleppa. Greinin er á undan kerfisleitinni og gildir líka við UPDATE
-- á línum (gikkurinn keyrir á UPDATE OF greitt_med, source, linur, is_credit), svo leiðrétting í söluritli breytir ekki
-- útkalli í úttekt. Skýr breyting á vidskiptategund sjálfri er virt eins og áður (fyrsta greinin).
-- Annað óbreytt frá lifandi skilgreiningu 04.12.2026.

CREATE OR REPLACE FUNCTION public.set_vidskiptategund()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
  v_teg text;
  v_num text;
begin
  if tg_op = 'UPDATE' and new.vidskiptategund is distinct from old.vidskiptategund then
    return new;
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
    if v_teg is not null then
      new.vidskiptategund := v_teg;
      return new;
    end if;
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
