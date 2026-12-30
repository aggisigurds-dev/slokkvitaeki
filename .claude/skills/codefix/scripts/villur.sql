-- /codefix skref 1: hvað hefur raunverulega bilað. Aðeins lestur. Hlutar A og B í execute_sql, C í query_logs (mest 24 klst. í einu).

-- A) Villur úr vöfrum og öppum, óleystar, 7 dagar
select uppruni, tegund, left(skilabod,160) skilabod, left(slod,70) slod, left(skra,80) skra, fjoldi, sidast_at
from villur where leyst_at is null and sidast_at > now() - interval '7 days' order by sidast_at desc limit 40;

-- B) Tímasett verk sem féllu, 7 dagar
select j.jobname, d.status, left(d.return_message,200) villa, count(*) n, max(d.start_time) sidast
from cron.job_run_details d join cron.job j using (jobid)
where d.status = 'failed' and d.start_time > now() - interval '7 days' group by 1,2,3 order by n desc limit 20;

-- C1) Villur gagnagrunnsins (query_logs, ClickHouse-mállýska)
-- select event_message m, count() n, max(timestamp) sidast from logs where source='postgres_logs'
--   and log_attributes['parsed.error_severity'] in ('ERROR','FATAL','PANIC','WARNING') group by m order by n desc limit 30
-- C2) Slóðir sem svara með villu
-- select log_attributes['response.status_code'] st, log_attributes['request.path'] p, count() n from logs where source='edge_logs'
--   and toInt32OrZero(log_attributes['response.status_code']) >= 400 group by st, p order by n desc limit 40
