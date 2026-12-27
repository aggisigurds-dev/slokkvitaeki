-- PRÓF: „Taka til baka" í nýja sniðinu tekur aðeins færslurnar í línunni. Endar á villu svo ALLT er rúllað til baka.
-- Vænt: RULLAD TIL BAKA >> adeins faerslan aftur=true | hinar halda=true | ny faersla tekin ut=true | allt til baka=true
do $$
declare s0 jsonb; a1 bigint; a2 bigint; a3 bigint; f1 text; f1g jsonb; s jsonb; ut text := '';
begin
  select settings into s0 from app_settings where id=1;
  select key, value into f1, f1g from jsonb_each(s0->'company_attachments') limit 1;
  perform app_settings_merge('{"company_attachments":{"__a__":[1]}}'::jsonb);
  select max(id) into a1 from audit_vernd where table_name='app_settings';
  update app_settings set settings = jsonb_set(settings, array['company_attachments',f1], '["breytt"]') where id=1;
  select max(id) into a2 from audit_vernd where table_name='app_settings';
  perform app_settings_merge('{"company_attachments":{"__b__":[2]},"__strengur__":"nytt"}'::jsonb);
  select max(id) into a3 from audit_vernd where table_name='app_settings';
  perform app_settings_endurheimta(a2,'company_attachments'); select settings into s from app_settings where id=1;
  ut := 'adeins faerslan aftur='||((s->'company_attachments'->f1)=f1g)::text||' | hinar halda='||(s->'company_attachments' ? '__a__' and s->'company_attachments' ? '__b__')::text;
  perform app_settings_endurheimta(a1,'company_attachments'); select settings into s from app_settings where id=1;
  ut := ut||' | ny faersla tekin ut='||(not (s->'company_attachments' ? '__a__') and s->'company_attachments' ? '__b__')::text;
  perform app_settings_endurheimta(a3,'company_attachments'); perform app_settings_endurheimta(a3,'__strengur__'); select settings into s from app_settings where id=1;
  raise exception 'RULLAD TIL BAKA >> % | allt til baka=%', ut, (s=s0);
end $$;
