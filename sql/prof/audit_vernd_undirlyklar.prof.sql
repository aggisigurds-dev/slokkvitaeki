-- PRÓF á sql/2026-12-27_audit_vernd_undirlyklar.sql — snertir EKKI lifandi töflur.
-- Afritar stillingarnar í tímabundna töflu sem heitir líka app_settings (pg_temp er leitað á undan public),
-- hengir nýju kveikjuna á hana, breytir á 17 vegu og athugar að hver einasta fyrri útgáfa endurgerist stafrétt.
-- Keyrsla: node sql/prof/keyra.cjs (setur föllin inn á milli merkjanna), eða líma útkomuna í SQL-ritilinn.
create temp table app_settings (id int primary key, settings jsonb, updated_at timestamptz) on commit drop;
insert into pg_temp.app_settings select id, settings, updated_at from public.app_settings where id = 1;
create temp table audit_vernd (id bigserial primary key, table_name text, op text, row_id text, old_row jsonb,
  changed_at timestamptz default clock_timestamp()) on commit drop;
create temp table nidurstada (nr int, hvad text, stenst boolean, baeti int, ms numeric) on commit drop;
--§FOLL§
create trigger t before update or delete on pg_temp.app_settings for each row execute function pg_temp.audit_vernd_guard();

do $prof$
declare
  s0 jsonb; s jsonb; i int; t0 timestamptz; v_id bigint; b int; fid text; breytingar text[]; adur jsonb[] := '{}'; ids bigint[] := '{}';
  heiti text[] := array['ein færsla breytt í viðhengjum','ný færsla í viðhengjum','færslu eytt úr viðhengjum','færsla sett á JSON-null',
    'JSON-null breytt í hlut','ársskoðun: einn reitur eins félags','hlutur tæmdur','tómur hlutur fylltur','hlutur verður strengur',
    'strengur verður hlutur','fylki breytt','nýr lykill','lykli eytt','þrír lyklar í einu','lykill með gæsalöppum og þ/æ','engin breyting','færsla færð og önnur felld samtímis'];
begin
  select settings into s from pg_temp.app_settings;
  select key into fid from jsonb_each(s->'company_attachments') limit 1;
  for i in 1..17 loop
    select settings into s0 from pg_temp.app_settings;
    s := s0;
    if i=1 then s := jsonb_set(s, array['company_attachments',fid], '[{"n":"prof"}]');
    elsif i=2 then s := jsonb_set(s, '{company_attachments,__nytt__}', '[1,2]');
    elsif i=3 then s := s #- array['company_attachments',fid];
    elsif i=4 then s := jsonb_set(s, '{company_attachments,__nytt__}', 'null');
    elsif i=5 then s := jsonb_set(s, '{company_attachments,__nytt__}', '{"a":{"b":null}}');
    elsif i=6 then select key into fid from jsonb_each(s->'arsskodun_customers') limit 1; s := jsonb_set(s, array['arsskodun_customers',fid,'__reitur__'], '"x"');
    elsif i=7 then s := jsonb_set(s, '{geocode_cache}', '{}');
    elsif i=8 then s := jsonb_set(s, '{geocode_cache}', '{"a":1,"b":null}');
    elsif i=9 then s := jsonb_set(s, '{inspection_trips}', '"strengur"');
    elsif i=10 then s := jsonb_set(s, '{inspection_trips}', '{"z":[]}');
    elsif i=11 then s := jsonb_set(s, '{tilbod_hub}', '[]');
    elsif i=12 then s := jsonb_set(s, '{__nyr_lykill__}', '{"k":1}');
    elsif i=13 then s := s - '__nyr_lykill__';
    elsif i=14 then s := jsonb_set(jsonb_set(jsonb_set(s,'{vidmot,__a__}','1'),'{co_bygging_mynd,__b__}','"m"'),'{uttekt_files}','null');
    elsif i=15 then s := jsonb_set(s, array['vidmot','þ"æ''{},ö\'], '"gildi"');
    elsif i=16 then s := s;
    elsif i=17 then s := jsonb_set(s #- '{vidmot,__a__}', '{vidmot,__c__}', '2'); end if;
    t0 := clock_timestamp();
    update pg_temp.app_settings set settings = s where id = 1;
    insert into nidurstada(nr,hvad,ms) values (i, heiti[i], round(extract(epoch from clock_timestamp()-t0)*1000,1));
    select max(id) into v_id from pg_temp.audit_vernd;
    ids := ids || v_id; adur := adur || s0;
  end loop;
  for i in 1..17 loop
    select pg_column_size(old_row) into b from pg_temp.audit_vernd where id = ids[i];
    update nidurstada set stenst = (pg_temp.audit_settings_endurgera(ids[i]) = adur[i]), baeti = b where nr = i;
  end loop;
  -- ein færsla breytt má ekki kosta meira en 20 kB (var ~960 kB)
  insert into nidurstada select 18, 'ein færsla í viðhengjum kostar undir 20 kB', baeti < 20000, baeti, null from nidurstada where nr = 1;
end $prof$;
select nr, hvad, stenst, baeti, ms from nidurstada order by nr;
