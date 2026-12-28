-- PRÓF á sql/2026-12-28_handvirk_vidskiptategund.sql — snertir EKKI lifandi töflur.
-- Tóm tímabundin tafla sem heitir líka solur (pg_temp er leitað á undan public): engin númeraröð og engir aðrir gikkir.
-- Föllin og báðir gikkirnir koma úr merkta hlutanum í flutningsskránni.
-- Keyrsla: node sql/prof/keyra.cjs sql/2026-12-28_handvirk_vidskiptategund.sql sql/prof/handvirk_vidskiptategund.prof.sql
create temp table solur on commit drop as select * from public.solur where false;
alter table pg_temp.solur add column if not exists vidskiptategund_handvirk boolean;
alter table pg_temp.solur alter column vidskiptategund_handvirk set default false;
create temp table nidurstada (nr int, hvad text, vaent text, kom text) on commit drop;
--§FOLL§

do $prof$
declare
  lina jsonb := '[{"desc":"óflokkuð lína"}]';
begin
  insert into solur (id, greitt_med, source, linur, is_credit, samtals, created_at) values (1, 'kort', 'pos', '[]', false, 100, now());
  insert into nidurstada select 1, 'korta-sala fær tegund sjálfvirkt', 'bud/false', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 1;
  update solur set vidskiptategund = 'uttekt' where id = 1;
  insert into nidurstada select 2, 'handvalin tegund merkist', 'uttekt/true', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 1;
  update solur set linur = lina where id = 1;
  insert into nidurstada select 3, 'línubreyting heldur handvali', 'uttekt/true', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 1;
  update solur set greitt_med = 'reidufe' where id = 1;
  insert into nidurstada select 4, 'breyttur greiðslumáti heldur handvali', 'uttekt/true', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 1;

  insert into solur (id, greitt_med, source, linur, is_credit, samtals, created_at) values (2, 'kort', 'pos', '[]', false, 100, now());
  update solur set vidskiptategund = 'bud' where id = 2;
  update solur set greitt_med = 'reikningur', source = 'uttekt' where id = 2;
  insert into nidurstada select 5, 'staðfest óbreytt gildi stendur', 'bud/true', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 2;

  insert into solur (id, greitt_med, source, linur, is_credit, samtals, vidskiptategund, created_at) values (3, 'reikningur', 'pos', '[]', false, 100, 'slokkvikerfi', now());
  insert into nidurstada select 6, 'tegund send með nýrri sölu stendur', 'slokkvikerfi/true', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 3;

  insert into solur (id, greitt_med, source, linur, is_credit, samtals, created_at) values (4, 'reikningur', 'pos', '[]', false, 100, now());
  insert into nidurstada select 7, 'ómerkt sala fær sjálfvirka tegund', 'ovisst/false', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 4;
  update solur set greitt_med = 'kort' where id = 4;
  insert into nidurstada select 8, 'ómerkt sala endurreiknast áfram', 'bud/false', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 4;

  insert into solur (id, num, customer_base_id, greitt_med, source, linur, is_credit, samtals, created_at) values (5, 'PROF-5', 42, 'kort', 'pos', '[]', false, 500, now() - interval '1 minute');
  update solur set vidskiptategund = 'uttekt' where id = 5;
  insert into solur (id, customer_base_id, greitt_med, source, linur, is_credit, samtals, created_at) values (6, 42, 'reikningur', 'pos', '[]', true, -500, now());
  insert into nidurstada select 9, 'kredit fylgir frumritinu', 'uttekt/PROF-5', coalesce(vidskiptategund,'-')||'/'||coalesce(kredit_a,'-') from solur where id = 6;
  update solur set vidskiptategund = 'bud' where id = 6;
  update solur set linur = lina where id = 6;
  insert into nidurstada select 10, 'handval á kredit stendur', 'bud/true', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 6;

  update solur set vidskiptategund = null where id = 1;
  insert into nidurstada select 11, 'hreinsuð tegund helst tóm og ómerkt', '-/false', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 1;
  update solur set linur = '[]' where id = 1;
  insert into nidurstada select 12, 'hreinsuð tegund reiknast aftur', 'bud/false', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 1;

  update solur set vidskiptategund_handvirk = false where id = 3;
  update solur set greitt_med = 'kort' where id = 3;
  insert into nidurstada select 13, 'sjálfvirk leiðrétting tekur flaggið af með sér setningu', 'bud/false', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 3;

  update solur set vidskiptategund = 'ovisst' where id = 2;
  update solur set greitt_med = 'kort' where id = 2;
  insert into nidurstada select 14, 'afhakað (ovisst) festist ekki', 'bud/false', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 2;
  insert into solur (id, greitt_med, source, linur, is_credit, samtals, vidskiptategund, created_at) values (7, 'kort', 'pos', '[]', false, 100, 'ovisst', now());
  insert into nidurstada select 15, 'ovisst send með nýrri sölu er endurreiknuð', 'bud/false', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 7;
  insert into solur (id, greitt_med, source, linur, is_credit, samtals, vidskiptategund, created_at) values (8, 'reikningur', 'vidbot-brunakerfi', '[]', false, 100, 'bud', now());
  update solur set linur = '[{"desc":"Skýrslugerð"},{"desc":"Akstur"}]' where id = 8;
  insert into nidurstada select 16, '494-bud heldur sér þótt línur breytist', 'bud/true', coalesce(vidskiptategund,'-')||'/'||vidskiptategund_handvirk::text from solur where id = 8;
end $prof$;

select nr, hvad, vaent, kom, kom is not distinct from vaent as stenst from nidurstada order by nr;
